import AVFoundation
import ExpoModulesCore
import ImageIO
import UIKit
import Vision

/// Thread-safe flag so JavaScript can stop an analysis that is running.
private final class CancelFlag: @unchecked Sendable {
  private let lock = NSLock()
  private var value = false
  func set(_ newValue: Bool) { lock.lock(); value = newValue; lock.unlock() }
  func get() -> Bool { lock.lock(); defer { lock.unlock() }; return value }
}

private func failure(_ code: String, _ message: String) -> Exception {
  return Exception(name: code, description: message, code: code)
}

public class PoseAnalyzerModule: Module {
  private let cancelFlag = CancelFlag()

  // The order here must match JOINTS in src/engine/types.ts.
  private static let joints: [VNHumanBodyPoseObservation.JointName] = [
    .nose, .neck, .leftShoulder, .rightShoulder, .leftElbow, .rightElbow,
    .leftWrist, .rightWrist, .root, .leftHip, .rightHip,
    .leftKnee, .rightKnee, .leftAnkle, .rightAnkle
  ]

  public func definition() -> ModuleDefinition {
    Name("PoseAnalyzer")
    Events("onProgress")

    Function("cancel") {
      self.cancelFlag.set(true)
    }

    AsyncFunction("analyze") { (url: URL, fps: Double, maxSeconds: Double) async throws -> [String: Any] in
      self.cancelFlag.set(false)
      return try await self.analyze(url: url, fps: fps, maxSeconds: maxSeconds)
    }

    AsyncFunction("saveStills") { (url: URL, times: [Double], prefix: String) async throws -> [String] in
      return try await self.saveStills(url: url, times: times, prefix: prefix)
    }
  }

  private func analyze(url: URL, fps: Double, maxSeconds: Double) async throws -> [String: Any] {
    let asset = AVURLAsset(url: url)
    guard let track = try await asset.loadTracks(withMediaType: .video).first else {
      throw failure("ERR_NO_VIDEO", "That file has no video in it.")
    }
    let (size, transform) = try await track.load(.naturalSize, .preferredTransform)
    let duration = try await asset.load(.duration).seconds
    let length = min(duration, maxSeconds)
    let orientation = Self.orientation(for: transform)
    let shown = size.applying(transform)
    let aspect = Double(abs(shown.width) / max(abs(shown.height), 1))

    let reader = try AVAssetReader(asset: asset)
    let output = AVAssetReaderTrackOutput(track: track, outputSettings: [
      kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarFullRange
    ])
    output.alwaysCopiesSampleData = false
    guard reader.canAdd(output) else {
      throw failure("ERR_FORMAT", "This video format can't be read.")
    }
    reader.add(output)
    reader.timeRange = CMTimeRange(start: .zero, duration: CMTime(seconds: length, preferredTimescale: 600))
    guard reader.startReading() else {
      throw failure("ERR_READ", reader.error?.localizedDescription ?? "The video couldn't be opened.")
    }

    let request = VNDetectHumanBodyPoseRequest()
    let step = 1.0 / fps
    var nextTime = 0.0
    var lastProgress = -1.0
    var lastCenter: CGPoint?
    var frames: [[Double]] = []
    var finished = false

    while !finished {
      if cancelFlag.get() {
        reader.cancelReading()
        throw failure("ERR_CANCELLED", "Analysis was cancelled.")
      }
      // The pool keeps memory flat on long clips.
      try autoreleasepool { () throws -> Void in
        guard let sample = output.copyNextSampleBuffer() else {
          finished = true
          return
        }
        let time = CMSampleBufferGetPresentationTimeStamp(sample).seconds
        guard time.isFinite, time + 0.001 >= nextTime, let pixels = CMSampleBufferGetImageBuffer(sample) else {
          return
        }
        nextTime = max(nextTime + step, time + step * 0.5)

        let handler = VNImageRequestHandler(cvPixelBuffer: pixels, orientation: orientation, options: [:])
        try handler.perform([request])
        frames.append(Self.encode(time: time, people: request.results ?? [], lastCenter: &lastCenter))

        let progress = min(1.0, time / max(length, 0.1))
        if progress - lastProgress >= 0.02 {
          lastProgress = progress
          self.sendEvent("onProgress", ["progress": progress])
        }
      }
    }

    if reader.status == .failed {
      throw failure("ERR_READ", reader.error?.localizedDescription ?? "The video couldn't be read.")
    }
    return ["aspect": aspect, "duration": duration, "frames": frames]
  }

  /// One row per frame: time, then x, y, confidence for each joint. Origin is bottom-left, 0 to 1.
  private static func encode(
    time: Double,
    people: [VNHumanBodyPoseObservation],
    lastCenter: inout CGPoint?
  ) -> [Double] {
    typealias Points = [VNHumanBodyPoseObservation.JointName: VNRecognizedPoint]
    var best: (points: Points, center: CGPoint, score: Double)?

    for person in people {
      guard let points = try? person.recognizedPoints(.all) else { continue }
      let seen = points.values.filter { $0.confidence > 0.2 }
      guard seen.count >= 5 else { continue }
      let xs = seen.map { Double($0.location.x) }
      let ys = seen.map { Double($0.location.y) }
      let width = xs.max()! - xs.min()!
      let height = ys.max()! - ys.min()!
      let center = CGPoint(x: (xs.max()! + xs.min()!) / 2, y: (ys.max()! + ys.min()!) / 2)
      // Prefer the biggest person, and stay with whoever we were already following.
      var score = (width * width + height * height).squareRoot()
      if let last = lastCenter {
        let dx = Double(center.x - last.x)
        let dy = Double(center.y - last.y)
        score -= 2 * (dx * dx + dy * dy).squareRoot()
      }
      if best == nil || score > best!.score { best = (points, center, score) }
    }

    var row = [time]
    guard let found = best else {
      row.append(contentsOf: [Double](repeating: 0, count: joints.count * 3))
      return row
    }
    lastCenter = found.center
    for joint in joints {
      if let point = found.points[joint] {
        row.append(contentsOf: [Double(point.location.x), Double(point.location.y), Double(point.confidence)])
      } else {
        row.append(contentsOf: [0, 0, 0])
      }
    }
    return row
  }

  private static func orientation(for t: CGAffineTransform) -> CGImagePropertyOrientation {
    // Some front-camera clips are stored mirrored.
    let mirrored = t.a * t.d - t.b * t.c < 0
    if abs(t.b) > abs(t.a) {
      if mirrored { return t.b > 0 ? .leftMirrored : .rightMirrored }
      return t.b > 0 ? .right : .left
    }
    if mirrored { return t.a < 0 ? .upMirrored : .downMirrored }
    return t.a < 0 ? .down : .up
  }

  /// Saves frames as JPEGs in Documents/stills and returns file names. Full paths are not
  /// returned because iOS can move the app's folder when the app is updated.
  private func saveStills(url: URL, times: [Double], prefix: String) async throws -> [String] {
    let generator = AVAssetImageGenerator(asset: AVURLAsset(url: url))
    generator.appliesPreferredTrackTransform = true
    generator.maximumSize = CGSize(width: 1000, height: 1000)
    generator.requestedTimeToleranceBefore = CMTime(seconds: 0.05, preferredTimescale: 600)
    generator.requestedTimeToleranceAfter = CMTime(seconds: 0.05, preferredTimescale: 600)

    var folder = try FileManager.default
      .url(for: .documentDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
      .appendingPathComponent("stills", isDirectory: true)
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    var values = URLResourceValues()
    values.isExcludedFromBackup = true
    try folder.setResourceValues(values)

    var names: [String] = []
    for (index, time) in times.enumerated() {
      let result = try await generator.image(at: CMTime(seconds: time, preferredTimescale: 600))
      guard let data = UIImage(cgImage: result.image).jpegData(compressionQuality: 0.8) else {
        throw failure("ERR_STILL", "A picture from the video couldn't be saved.")
      }
      let name = "\(prefix)-\(index).jpg"
      try data.write(to: folder.appendingPathComponent(name), options: [.atomic, .completeFileProtection])
      names.append(name)
    }
    return names
  }
}

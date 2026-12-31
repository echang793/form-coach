Pod::Spec.new do |s|
  s.name           = 'PoseAnalyzer'
  s.version        = '1.0.0'
  s.summary        = 'On-device body pose tracking for video'
  s.description    = 'Runs Apple Vision body pose detection over a local video file'
  s.author         = ''
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = {
    :ios => '16.4',
    :tvos => '16.4'
  }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'Vision', 'AVFoundation', 'UIKit'

  # Swift/Objective-C compatibility
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  s.source_files = "**/*.{h,m,mm,swift,hpp,cpp}"
end

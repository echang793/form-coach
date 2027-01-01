#!/bin/bash
# Builds Good Habits and installs it on the iPhone plugged into this Mac.
# Run it again any time to update the app or renew the 7-day free signing.
set -e
cd "$(dirname "$0")"
stop() { echo; echo "STOPPED: $1"; exit 1; }

[ "$(uname)" = "Darwin" ] || stop "This has to run on a Mac."
xcodebuild -version >/dev/null 2>&1 || stop "Open Xcode once and let it finish setting up. Then run: sudo xcode-select -s /Applications/Xcode.app"
command -v node >/dev/null || stop "Install Node.js (the LTS version) from https://nodejs.org, then run this again."
[ "$(node -p 'process.versions.node.split(".")[0]')" -ge 22 ] || stop "Your Node.js is too old. Install the LTS version from https://nodejs.org, then run this again."
if ! command -v pod >/dev/null; then
  command -v brew >/dev/null || stop "Install Homebrew from https://brew.sh, then run this again."
  echo "Installing CocoaPods..."; brew install cocoapods
fi

if [ ! -f .bundle-id ]; then
  # A free Apple account needs an app ID that nobody else has used.
  echo "com.formcoach.app$(openssl rand -hex 4)" > .bundle-id
fi
echo "App ID: $(cat .bundle-id)  (keep the .bundle-id file: changing it makes a separate app with no data)"

echo "Installing libraries..."; npm ci
echo "Checking the app..."; npm run check
npx expo prebuild -p ios

if ! security find-identity -v -p codesigning | grep -q "Apple Development"; then
  open ios/*.xcworkspace
  echo
  echo "ONE-TIME SIGNING SETUP in the Xcode window that just opened:"
  echo "  1. Xcode menu > Settings > Accounts: add your Apple Account."
  echo "  2. Click the blue FormCoach icon at the top left, then Signing & Capabilities."
  echo "  3. Under Team, choose your name (Personal Team)."
  echo "  4. Close Xcode and run this script again."
  exit 0
fi

echo "Plug in and unlock the iPhone, then pick it from the list."
npx expo run:ios --device --configuration Release
echo
echo "Installed. If the iPhone says 'Untrusted Developer', open Settings > General > VPN & Device Management and trust it."

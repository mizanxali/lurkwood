#!/usr/bin/env bash
# Puts every font in assets/fonts into both native apps. Safe to run again.
# Do not run it during `pod install`: that rewrites the same Xcode project.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p android/app/src/main/assets/fonts
cp assets/fonts/*.ttf android/app/src/main/assets/fonts/
POD=$(ls -d /opt/homebrew/Cellar/cocoapods/*/libexec/bin/pod | tail -1)
export GEM_HOME; GEM_HOME=$(dirname "$(dirname "$POD")")
RUBY=$(head -1 "$POD" | sed 's/^#!//;s/^\/usr\/bin\/env //;s/ .*//')
"$RUBY" -e '
require "xcodeproj"
p = Xcodeproj::Project.open("ios/Lurkwood.xcodeproj")
t = p.targets.find { |x| x.name == "Lurkwood" }
g = p.main_group["Fonts"] || p.main_group.new_group("Fonts")
Dir["assets/fonts/*.ttf"].sort.each do |f|
  ref = g.files.find { |x| x.path == "../" + f } || g.new_file("../" + f)
  t.resources_build_phase.add_file_reference(ref, true)
end
p.save'
grep -c "ttf in Resources" ios/Lurkwood.xcodeproj/project.pbxproj

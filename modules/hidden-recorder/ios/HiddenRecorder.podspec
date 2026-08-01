require 'json'

package = JSON.parse(File.read(File.join(__dir__, '..', 'expo-module.config.json')))

Pod::Spec.new do |s|
  s.name           = 'HiddenRecorder'
  s.version        = '0.1.0'
  s.summary        = 'Custos hidden recorder (iOS volume-button trigger).'
  s.description    = 'Volume-button gesture trigger for the Custos evidence recorder.'
  s.author         = 'Custos Diretriz'
  s.homepage       = 'https://www.custosdiretriz.com'
  s.platforms      = { :ios => '15.1', :tvos => '15.1' }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }

  s.source_files = "**/*.{h,m,mm,swift,hpp,cpp}"
end

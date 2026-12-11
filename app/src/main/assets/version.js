/* Ant Empire · firma de versión centralizada */
(function(root){
  'use strict';
  root.ANT_EMPIRE_VERSION = Object.freeze({
    name: 'Ant Empire',
    version: '0.6.4',
    versionCode: 10,
    channel: 'public-test',
    packageId: 'com.sergiodev.AntEmpire1',
    platform: 'android',
    orientation: 'landscape',
    developer: 'SergioOficial',
    manifest: 'https://raw.githubusercontent.com/SergioOficial/Ant-Empire/main/version.json',
    release: 'https://github.com/SergioOficial/Ant-Empire/releases/latest/download/ant-empire.apk'
  });
  var label = document.getElementById('versionLabel');
  if (label) label.textContent = 'v' + root.ANT_EMPIRE_VERSION.version + ' · PUBLIC TEST';
})(window);

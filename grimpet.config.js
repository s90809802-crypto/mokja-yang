// 우성님 전용 "그림펫" 빌드 설정 (맥 전용, 배포/자동 업데이트 없음)
const base = require('./package.json').build;
module.exports = {
  ...base,
  appId: 'kr.ccc.grimpet',
  productName: 'Grim Pet',
  artifactName: 'grim-pet-${version}-${arch}.${ext}',
  extraMetadata: { petVariant: 'custom', productName: 'Grim Pet', name: 'grim-pet' },
  mac: { ...base.mac, target: [{ target: 'dmg', arch: ['arm64'] }], extendInfo: { LSUIElement: true, CFBundleDisplayName: '그림펫' } },
  publish: null,
};

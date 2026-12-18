/**
 * electron-builder `afterPack` hook.
 *
 * Chromium's software Vulkan/GL fallback (`vk_swiftshader*.dll`,
 * `vulkan-1.dll`) is deliberately retained: VM and remote-desktop machines
 * without a usable GPU driver depend on it, and stripping it made those
 * machines slow or blank. `dxcompiler.dll` is likewise kept for Electron 45's
 * Skia Graphite hardware rasterization path.
 */
const afterPack = async context => {
  if (context.electronPlatformName === 'win32') {
    console.log('  • keeping Chromium software rendering fallback (SwiftShader/Vulkan)');
  }
};

module.exports = afterPack;

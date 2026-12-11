declare module "vanta/dist/vanta.fog.min" {
  interface VantaEffect {
    destroy: () => void;
    resize?: () => void;
  }
  const VantaFog: (options: Record<string, unknown>) => VantaEffect;
  export default VantaFog;
}

declare module "vanta/dist/vanta.waves.min" {
  interface VantaEffect {
    destroy: () => void;
    resize?: () => void;
  }
  const VantaWaves: (options: Record<string, unknown>) => VantaEffect;
  export default VantaWaves;
}

declare module "vanta/dist/vanta.net.min" {
  interface VantaEffect {
    destroy: () => void;
    resize?: () => void;
  }
  const VantaNet: (options: Record<string, unknown>) => VantaEffect;
  export default VantaNet;
}

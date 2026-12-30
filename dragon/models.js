import * as T from './three.module.min.js';
import { GLTFLoader } from './GLTFLoader.js';
import { makeCat } from './cat.js';
import { makeCourier } from './rider.js';

const loader = new GLTFLoader();
const [body, passenger, temples, terrain] = await Promise.all(
  ['cat', 'rider', 'temple', 'pass'].map(
    async (name) => (await loader.loadAsync(new URL(name + '.glb', import.meta.url).href)).scene,
  ),
);
export { temples, terrain };
export function mount() {
  const cat = makeCat(body),
    courier = makeCourier(passenger);
  cat.seat.add(courier.root);
  return {
    root: cat.root,
    update(frame) {
      cat.update(frame);
      courier.update(frame);
    },
  };
}

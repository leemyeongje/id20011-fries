/* Silhouette geometry and index bins from FRIES Design Guidelines.html. */
const Morphology = (() => {
  const classes = {
    straight: { name: "Straight-cut", code: "S", width: 9 },
    shoestring: { name: "Shoestring", code: "SH", width: 5 },
    steak: { name: "Steak-cut", code: "ST", width: 17 },
    crinkle: { name: "Crinkle-cut", code: "C", width: 10 },
    wedge: { name: "Wedge", code: "W", width: 20 },
  };
  const classKeys = Object.keys(classes);
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function rng(seed) {
    return () => {
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = t + Math.imul(t ^ (t >>> 7), 61 | t) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function mix32(seed) {
    seed = Math.imul(seed ^ 0x9E3779B9, 0x85EBCA6B);
    seed ^= seed >>> 13;
    seed = Math.imul(seed, 0xC2B2AE35);
    return (seed ^ (seed >>> 16)) >>> 0;
  }

  function seededSpecimen(seed) {
    const random = rng(mix32(seed));
    const type = classKeys[Math.floor(random() * 5)];
    const len = 40 + Math.floor(random() * 6) * 12;
    const widthFactor = .75 + Math.floor(random() * 5) * .125;
    const bend = -36 + Math.floor(random() * 7) * 12;

    return {
      seed, type, len, bend,
      wid: Math.round(classes[type].width * widthFactor * 2) / 2,
      taper: +(random() * .5).toFixed(2),
      irr: +(random() * .6).toFixed(2),
      endAng: Math.round(random() * 18),
      freq: +(2.2 + random() * 2.6).toFixed(1),
    };
  }

  function codeOf(specimen) {
    const lengthBin = clamp(Math.round((specimen.len - 40) / 12), 0, 5) + 1;
    const widthBin = clamp(Math.round((specimen.wid / classes[specimen.type].width - .75) / .125), 0, 4) + 1;
    const bendBin = clamp(Math.round((specimen.bend + 36) / 12), 0, 6) + 1;
    return `${classes[specimen.type].code}-L${lengthBin}W${widthBin}B${bendBin}`;
  }

  function noise(random) {
    const samples = Array.from({ length: 64 }, random);
    return x => {
      x = Math.max(0, x);
      const index = Math.floor(x);
      const weight = (1 - Math.cos((x - index) * Math.PI)) / 2;
      return samples[index % 64] * (1 - weight) + samples[(index + 1) % 64] * weight;
    };
  }

  function silhouette(specimen) {
    const random = rng(specimen.seed * 7919 + 13);
    const angleNoise = noise(random);
    const topNoise = noise(random);
    const bottomNoise = noise(random);
    const widthNoise = noise(random);
    const { len, wid, irr, taper, endAng, freq, type } = specimen;
    const wedge = type === "wedge";
    const radians = specimen.bend * Math.PI / 180;
    const angleAt = distance => -radians / 2 + radians * distance / len
      + (angleNoise(Math.max(0, distance / len * 3 + 1)) - .5) * irr * .3;

    const overshoot = wid + 8;
    const step = .2;
    const centerline = [];
    let x = 0;
    let y = 0;
    for (let distance = -overshoot; distance <= len + overshoot + step; distance += step) {
      centerline.push([x, y]);
      const angle = angleAt(distance);
      x += Math.cos(angle) * step;
      y += Math.sin(angle) * step;
    }

    function centerAt(distance) {
      const sample = (distance + overshoot) / step;
      const index = clamp(Math.floor(sample), 0, centerline.length - 2);
      const offset = clamp(sample - index, 0, 1);
      return centerline[index].map((coordinate, axis) =>
        coordinate + (centerline[index + 1][axis] - coordinate) * offset
      );
    }

    const progressAt = distance => clamp(distance / len, 0, 1);
    const rippleAt = distance => type === "crinkle" ? wid * .075 * Math.sin(2 * Math.PI * distance * freq / 10) : 0;
    function halfWidthAt(distance) {
      const progress = progressAt(distance);
      if (wedge) {
        return wid * .92 * Math.sin(Math.PI * (.02 + .96 * progress)) ** .6 * (1 - taper * .4 * progress);
      }
      return wid / 2 * (1 - taper * .55 * progress) * (1 + (widthNoise(progress * 4) - .5) * irr * .2);
    }

    const topAt = distance => halfWidthAt(distance) + rippleAt(distance)
      + (topNoise(progressAt(distance) * 7) - .5) * irr * wid * (wedge ? .08 : .16);
    const bottomAt = distance => {
      const variation = (bottomNoise(progressAt(distance) * 7) - .5) * irr * wid;
      return wedge ? wid * .04 + variation * .03 : halfWidthAt(distance) - rippleAt(distance) + variation * .16;
    };

    const endOffset = () => Math.tan(endAng * (random() * 2 - 1) * Math.PI / 180) * wid / 2;
    const start = wedge ? 0 : endOffset();
    const end = wedge ? 0 : endOffset();
    function edge(from, to, heightAt, side) {
      return Array.from({ length: 151 }, (_, index) => {
        const distance = from + (to - from) * index / 150;
        const [cx, cy] = centerAt(distance);
        const angle = angleAt(distance);
        const height = heightAt(distance) * side;
        return [cx + Math.sin(angle) * height, cy - Math.cos(angle) * height];
      });
    }

    const top = edge(start, len + end, topAt, 1);
    const bottom = edge(-start, len - end, bottomAt, -1);
    const cutPoint = (a, b) => a.map((value, axis) => (value + b[axis]) / 2 + (random() - .5) * irr * 1.2);
    const outline = [
      ...top,
      cutPoint(top.at(-1), bottom.at(-1)),
      ...bottom.slice().reverse(),
      cutPoint(bottom[0], top[0]),
    ];
    const startCenter = centerAt(0);
    const endCenter = centerAt(len);
    const center = startCenter.map((value, axis) => (value + endCenter[axis]) / 2);

    return { outline, center };
  }

  return { classes, clamp, seededSpecimen, codeOf, silhouette };
})();

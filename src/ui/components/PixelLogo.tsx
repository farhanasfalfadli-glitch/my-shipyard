/**
 * Logo "MY SHIPYARD" dari huruf pixel 5×7 buatan sendiri, diekstrusi ke kanan-bawah agar
 * senada dengan peta pixel 3D. Murni SVG; teks aksesibelnya diberikan oleh pemanggil.
 */
const GLYPHS: Record<string, readonly string[]> = {
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['111', '010', '010', '010', '010', '010', '111'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  /** Jangkar kecil sebagai lambang. */
  '⚓': ['0011100', '0010100', '0011100', '0001000', '1001001', '1101011', '0111110'],
};

interface Cell {
  x: number;
  y: number;
}

function cells(text: string, ox: number, oy: number): { list: Cell[]; width: number } {
  const list: Cell[] = [];
  let x = ox;
  for (const ch of text) {
    if (ch === ' ') {
      x += 3;
      continue;
    }
    const rows = GLYPHS[ch];
    if (!rows) continue;
    rows.forEach((row, y) => {
      for (let i = 0; i < row.length; i++) if (row[i] === '1') list.push({ x: x + i, y: oy + y });
    });
    x += (rows[0]?.length ?? 0) + 1;
  }
  return { list, width: x - ox - 1 };
}

interface Layer {
  list: Cell[];
  face: string;
  light: string;
  side: string;
  scale: number;
}

const DEPTH = 3;
const STEP = 0.34;

function Pixels({ layer, pass }: { layer: Layer; pass: 'outline' | 'side' | 'face' }) {
  const { list, scale: s } = layer;
  return list.map((c) => {
    const key = `${pass}-${String(c.x)}-${String(c.y)}`;
    const x = c.x * s;
    const y = c.y * s;
    if (pass === 'outline') {
      const d = DEPTH * STEP * s;
      return (
        <rect key={key} x={x - 0.3 * s} y={y - 0.3 * s} width={s * 1.6 + d} height={s * 1.6 + d} />
      );
    }
    if (pass === 'side') {
      return Array.from({ length: DEPTH }, (_, i) => (
        <rect
          key={`${key}-${String(i)}`}
          x={x + (i + 1) * STEP * s}
          y={y + (i + 1) * STEP * s}
          width={s}
          height={s}
          fill={layer.side}
        />
      ));
    }
    return (
      <g key={key}>
        <rect x={x} y={y} width={s} height={s} fill={layer.face} />
        <rect x={x} y={y} width={s} height={s * 0.28} fill={layer.light} />
      </g>
    );
  });
}

export function PixelLogo({ className = '' }: { className?: string }) {
  // "⚓ MY" kecil (skala 1) di atas "SHIPYARD" besar (skala 2), dalam satuan pixel art.
  const top = cells('⚓ MY', 0, 0);
  const big = cells('SHIPYARD', 0, 0);
  const small: Layer = {
    list: top.list,
    face: '#ff7a1a',
    light: '#ffb070',
    side: '#9c3f00',
    scale: 6,
  };
  const large: Layer = {
    list: big.list.map((c) => ({ x: c.x, y: c.y + 5 })),
    face: '#f4f7fa',
    light: '#ffffff',
    side: '#ff7a1a',
    scale: 12,
  };
  const width = big.width * 12 + 16;
  const height = (7 + 5) * 12 + 16;
  const layers = [small, large];
  return (
    <svg
      aria-hidden="true"
      viewBox={`-6 -6 ${String(width)} ${String(height)}`}
      className={className}
      shapeRendering="crispEdges"
    >
      <g fill="#070e1a">
        {layers.map((l, i) => (
          <Pixels key={`o${String(i)}`} layer={l} pass="outline" />
        ))}
      </g>
      {layers.map((l, i) => (
        <Pixels key={`s${String(i)}`} layer={l} pass="side" />
      ))}
      {layers.map((l, i) => (
        <Pixels key={`f${String(i)}`} layer={l} pass="face" />
      ))}
    </svg>
  );
}

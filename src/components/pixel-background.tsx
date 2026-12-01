import type { BackgroundKind } from "@/lib/appearance";

function Cloud({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <g className="pixel-cloud">
        <path d="M0 24h16V8h16V0h48v8h16v16h16v24H0Z" />
      </g>
    </g>
  );
}
function Pine({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <rect className="pixel-trunk" x="-4" y="-32" width="8" height="40" />
      <g className="pixel-leaves">
        <path d="M-8-96H8v12h12v12h12v12H20v8h20v12h12v12H28v8h24v12H-52v-12h24v-8h-24v-12h12v-12h20v-8h-12v-12h12v-12h12Z" />
      </g>
    </g>
  );
}
function PixelFloor() {
  return (
    <svg
      className="pixel-floor"
      viewBox="0 0 1440 48"
      preserveAspectRatio="xMidYMax slice"
      shapeRendering="crispEdges"
    >
      <g className="pixel-tide">
        <path d="M0 32H16V16H32V32H64V40H96V24H112V8H144V24H176V40H208V24H224V32H240V16H256V8H288V24H304V40H336V32H352V16H384V32H416V24H432V40H464V32H480V8H512V24H544V40H576V24H592V16H624V32H656V24H672V40H704V16H736V32H768V24H784V8H816V24H848V40H880V32H896V16H928V32H960V24H976V40H1008V32H1024V8H1056V24H1088V40H1120V24H1136V16H1168V32H1200V24H1216V40H1248V16H1280V32H1312V24H1328V8H1360V24H1392V40H1424V24H1440V64H0Z" />
      </g>
    </svg>
  );
}

export function PixelBackground({ kind }: { kind: BackgroundKind }) {
  return (
    <div
      className={`space-background pixel-scene pixel-scene--${kind}`}
      data-background={kind}
      aria-hidden="true"
    >
      {kind === "clouds" && (
        <svg
          className="pixel-sky"
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMid slice"
          shapeRendering="crispEdges"
        >
          <Cloud x={100} y={110} scale={1.6} />
          <Cloud x={580} y={70} scale={1.4} />
          <Cloud x={1130} y={190} scale={1.8} />
          <Cloud x={360} y={400} scale={1.2} />
          <Cloud x={860} y={550} scale={1.6} />
          <Cloud x={80} y={720} scale={1.2} />
        </svg>
      )}
      {kind === "meadow" && (
        <svg
          className="pixel-landscape"
          viewBox="0 0 1440 240"
          preserveAspectRatio="xMidYMax slice"
          shapeRendering="crispEdges"
        >
          <path
            className="pixel-hill-far"
            d="M0 152h80v-16h80v-16h96v16h96v16h112v-16h80v-16h112v-16h80v16h96v16h112v-16h80v-16h112v16h112v16h96v-16h96v120H0Z"
          />
          <g className="pixel-trees-far">
            <Pine x={160} y={160} scale={0.65} />
            <Pine x={570} y={144} scale={0.7} />
            <Pine x={920} y={152} scale={0.65} />
            <Pine x={1260} y={156} scale={0.75} />
          </g>
          <path
            className="pixel-hill-near"
            d="M0 200h96v-8h112v-8h96v16h112v-8h112v-16h96v8h112v16h112v-8h96v-8h112v16h112v-8h112v-8h112v56H0Z"
          />
          <g className="pixel-trees-near">
            <Pine x={300} y={208} />
            <Pine x={710} y={192} scale={0.9} />
            <Pine x={1110} y={208} scale={1.05} />
          </g>
          <g className="pixel-flowers">
            {[210, 450, 620, 830, 1000, 1300].map((x, i) => (
              <g key={x} transform={`translate(${x} ${204 + (i % 2) * 16})`}>
                <path
                  className="pixel-grass"
                  d="M0 0h4v20H0ZM-4 8H0v4h-4Zm8-4h4v4H4Z"
                />
                <g className="pixel-flower-head">
                  <path d="M-4-4H8v4h4v8H8v4H-4V8h-4V0h4Z" />
                  <rect className="pixel-flower-centre" width="4" height="4" />
                </g>
              </g>
            ))}
          </g>
        </svg>
      )}
      {kind === "ocean" && (
        <svg
          className="pixel-landscape pixel-ocean"
          viewBox="0 0 1440 240"
          preserveAspectRatio="xMidYMax slice"
          shapeRendering="crispEdges"
        >
          <g className="pixel-wave pixel-wave-far">
            <path d="M-48 152h112v-8h144v8h144v-16h112v8h128v8h128v-8h144v-8h112v16h144v-8h128v8h240v104H-48Z" />
          </g>
          <g className="pixel-wave pixel-wave-near">
            <path d="M-48 192h96v-8h128v8h128v8h112v-8h128v-8h128v8h128v-8h128v8h128v8h128v-8h128v-8h144v72H-48Z" />
          </g>
          <g className="pixel-water-light">
            {[180, 380, 560, 780, 990, 1230].map((x, i) => (
              <path
                key={x}
                className="pixel-glint"
                d={`M${x} ${168 + (i % 3) * 20}h24v4h-24Zm8-4h8v12h-8Z`}
              />
            ))}
          </g>
        </svg>
      )}
      {kind === "stars" && (
        <svg
          className="pixel-sky pixel-night"
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMid slice"
          shapeRendering="crispEdges"
        >
          <g className="pixel-moon">
            <path d="M1096 100h40v8h16v16h8v40h-8v16h-16v8h-40v-8h-16v-16h-8v-40h8v-16h16Z" />
            <path
              className="pixel-moon-shade"
              d="M1136 108h16v16h8v40h-8v16h-16v8h-24v-8h16v-16h8Z"
            />
          </g>
          {[
            [130, 140],
            [400, 80],
            [670, 190],
            [950, 85],
            [1300, 360],
            [250, 430],
            [540, 560],
            [810, 430],
            [1090, 650],
            [100, 740],
            [710, 760],
            [1360, 800],
          ].map(([x, y], i) => (
            <g
              key={i}
              className={`pixel-star pixel-star-${i % 3}`}
              transform={`translate(${x} ${y})`}
            >
              <path d="M-4-12H4v8h8v8H4v8h-8V4h-8v-8h8Z" />
            </g>
          ))}
        </svg>
      )}
      {(kind === "pixels" || kind === "clouds" || kind === "stars") && (
        <PixelFloor />
      )}
    </div>
  );
}

import { For, Match, Show, Switch } from "solid-js";
import "./city-banner.css";

const scenes = {
  market: ["#50aaad", "#ffe4a3", "#367683"],
  office: ["#d77b52", "#ffcb79", "#8d5652"],
  school: ["#729fa8", "#ffe4a3", "#507785"],
  hall: ["#58719a", "#ffe4a3", "#384f75"],
  diner: ["#384273", "#f7e6a2", "#2d355d"],
} as const;
type Scene = keyof typeof scenes;
const skyline = [70, 50, 94, 72, 86, 47, 92, 81, 102, 78, 42, 84, 66, 91, 48, 69];

function CityBackdrop(props: { scene: Scene }) {
  const color = () => scenes[props.scene];
  return (
    <>
      <rect width="400" height="160" fill={color()[0]} />
      <Show
        when={props.scene === "diner"}
        fallback={
          <path
            d="M75 103 8 0H43l67 103M131 92 128 0h24l3 92m6-10L244 0h33l-96 82m10 3L380 0h20v7L207 85"
            fill={color()[1]}
            opacity=".15"
          />
        }
      >
        <path
          d="M69 27h2m23 6h2m47-15h2m81 20h2m12-29h2m29 34h2m10-21h2m24-10h2m30 7h2m17 18h2"
          stroke="#f8dfa3"
          stroke-width="2"
        />
      </Show>
      <circle cx="163" cy={props.scene === "diner" ? 33 : 68} r={props.scene === "diner" ? 21 : 47} fill={color()[1]} />
      <path d="M7 72h112l24-6H24m102-23h93l18-6h-78m137 12h112v-5h-77" fill={color()[1]} opacity=".6" />
      <For each={skyline}>
        {(height, i) => (
          <g transform={`translate(${i() * 26} ${151 - height})`}>
            <rect width="28" height={height} fill={color()[2]} />
            <rect x="4" y="-6" width="17" height="10" fill={color()[2]} />
            <path
              d="M5 10v40m8-40v40m8-40v40"
              fill="none"
              stroke={color()[1]}
              stroke-width="3"
              stroke-dasharray="4 7"
              opacity={props.scene === "diner" ? ".64" : ".3"}
            />
          </g>
        )}
      </For>
      <path d="M0 119h400v41H0z" fill="#192d3c" />
      <path d="M0 132h400m-400 4h400m-330 16h267" stroke="#739499" stroke-width="2" opacity=".58" />
    </>
  );
}

function Warehouse() {
  return (
    <>
      <path d="M222 122V59l60-31 60 31V36h58v86" fill="#6c3e3b" />
      <path d="M222 59h116v62H222" fill="#c46d49" />
      <path d="M222 59l60-31 60 31Zm-8 4 68-36 68 36" fill="#f3a05c" stroke="#ffcd88" stroke-width="3" />
      <path d="M274 52v-8h16v8M244 122V70h75v52" fill="#233745" />
      <path d="M242 69h79m-77 8h75m-75 7h75" stroke="#744135" stroke-width="5" />
      <path d="M343 47h57m-57 14h57" stroke="#f3aa5b" stroke-width="7" stroke-dasharray="9 5" />
      <path d="M374 35V9h12v26m-86 7V14h12v33" fill="#8f4842" />
      <path d="M372 12h16m-90 5h16" stroke="#ffc37e" stroke-width="5" />
      <g transform="translate(101 61)">
        <path d="M0 71h180l-29 10H32" fill="#0c202a" />
        <path d="M12 41 5 54v15h51V19H29L19 39Z" fill="#efaa4d" />
        <path d="M22 41l9-18h18v18zm17 4v15H23V45" fill="#2a4850" />
        <path d="M28 34l5-9h7l-6 13h-8" fill="#9ed5d2" />
        <path d="M7 54h9M23 18h35" stroke="#ffe0a6" stroke-width="5" />
        <path d="M53 56h118v13H53" fill="#bf493c" />
        <For each={[61, 96, 131]}>
          {(x) => (
            <g transform={`translate(${x} 23)`}>
              <path d="M0 0h33v33H0z" fill="#efad68" />
              <path d="M4 5h25v23H4z" fill="#aa5a3b" />
              <path d="M4 26 29 6M4 6l25 20" fill="none" stroke="#f1ad6b" stroke-width="4" />
              <path d="M3 0q1-12 9-9 11-12 16 1l4 8" fill={x === 96 ? "#f16947" : "#90b75d"} />
            </g>
          )}
        </For>
        <For each={[28, 121, 149]}>
          {(x) => (
            <g transform={`translate(${x} 69)`}>
              <circle r="13" fill="#132132" />
              <circle r="7" fill="#d68254" />
              <circle r="3" fill="#f7db8f" />
            </g>
          )}
        </For>
      </g>
      <path d="M345 68h55v78h-55z" fill="#5c3332" />
      <path d="M320 83l19-16h61v23h-80" fill="#ea6043" />
      <path d="M328 86h76" stroke="#ffe5ab" stroke-width="8" stroke-dasharray="10 10" />
      <path d="M330 144v-25h70v25" fill="#cc7644" />
      <path d="M330 121h70m-70 11h70" stroke="#efac63" stroke-width="3" />
      <path d="M334 119q8-11 13-7 12-15 17-2 5-6 12 3 16-11 23 3v3" fill="#98b05e" />
    </>
  );
}
function Institute() {
  return (
    <>
      <path d="M115 110V70h263v54H115" fill="#763e36" />
      <path d="M111 67h273v8H111z" fill="#ffca82" />
      <path d="M123 88h245m-245 21h245" stroke="#ef9760" stroke-width="14" stroke-dasharray="10 6" />
      <path d="M226 55V25h38v30" fill="#e1ae70" />
      <path d="M218 26l27-19 27 19H218" fill="#214555" />
      <path d="M245 5V0m-26 26h52" stroke="#ffd889" stroke-width="3" />
      <circle cx="245" cy="38" r="10" fill="#fff0bd" stroke="#703e35" stroke-width="2" />
      <path d="M245 31v7l5 2" stroke="#703e35" fill="none" stroke-width="2" />
      <path d="M163 76h164v52H163" fill="#493238" />
      <path d="M224 124V98a21 21 0 0 1 42 0v26" fill="#a36b46" />
      <path d="M231 125V98a14 14 0 0 1 28 0v27" fill="#1c3240" />
      <path d="M151 76l94-31 94 31" fill="#cf8755" stroke="#ffdf92" stroke-width="5" />
      <path d="M150 76h190m-180 6h170" stroke="#f6bd75" stroke-width="4" />
      <path d="M177 85v40m28-40v40m79-40v40m28-40v40" stroke="#ffe5a1" stroke-width="14" />
      <path d="M161 125h166v6h8v6h10v6H146v-6h8v-6h7" fill="#f9d597" />
      <path d="M160 130h168m-174 6h181" stroke="#ad704b" stroke-width="2" />
      <For each={[125, 366]}>
        {(x) => (
          <g transform={`translate(${x} 116)`}>
            <path d="M0-12v37" stroke="#784138" stroke-width="7" />
            <path d="M-23-14Q-21-66 3-66 20-66 26-15 26 4 4 9-22 8-23-14" fill="#23594f" />
            <path d="M-23-14Q-18-66 3-66L-7-25 5-32-15 1Z" fill="#9fb95e" />
            <path d="M-31 29q4-18 17-13 12-16 21 1 16-8 24 12" fill="#417e58" />
          </g>
        )}
      </For>
    </>
  );
}

function Highrise() {
  return (
    <>
      <path
        d="M112 125V53m24-13 86-4 14 42h-10m-110-19 10-30 9 14m-27 8 97-15"
        stroke="#203544"
        stroke-width="4"
        fill="none"
      />
      <path d="M113 53l15 24-15 27m14-67v86m59-86v31" stroke="#203544" stroke-width="2" fill="none" />
      <rect x="177" y="65" width="19" height="8" fill="#f4b869" />
      <For each={[0, 1]}>
        {(n) => (
          <g transform={n === 0 ? "translate(245 0)" : "translate(356 40) scale(.75)"}>
            <path d="M-62 137V92h15V73h13V45h16V26h12V13H6V26h12v19h16v28h13v19h15v45" fill="#f1ac58" />
            <path d="M0 13h6v13h12v19h16v28h13v19h15v45H0" fill="#ae5240" />
            <path d="M0 17V0m-17 26h34m-51 19h68m-81 28h94m-109 19h124" stroke="#ffdb8d" stroke-width="3" />
            <For each={[-52, -39, -26, -13, 0, 13, 26, 39, 52]}>
              {(x) => (
                <path
                  d={`M${x} ${[30, 50, 54, 78, 97][Math.abs(x) / 13]}V122`}
                  stroke="#203a49"
                  stroke-width="7"
                  stroke-dasharray="9 4"
                />
              )}
            </For>
            <path d="M-11 137v-18h22v18" fill="#1b3140" />
            <path d="M-68 139h136" stroke="#ffd989" stroke-width="5" />
          </g>
        )}
      </For>
      <path d="M83 146h317" stroke="#132736" stroke-width="7" />
    </>
  );
}

function Diner() {
  return (
    <>
      <path d="M97 125V75l12-13h241l50 16v47" fill="#e7704d" />
      <path d="M108 76h240l52 14v20l-52-6H108" fill="#ffe5a8" />
      <path d="M118 118h232l50 3" stroke="#ffad6e" stroke-width="4" />
      <path d="M122 77v28m36-28v28m36-28v28m36-28v28m36-28v28m36-28v28m36-28v28" stroke="#974650" stroke-width="4" />
      <path d="M95 70h256l49 15M95 109h255l49 5" stroke="#ffb5a2" stroke-width="5" />
      <path d="M135 79v10h12V79m58 0v10h12V79m96 0v10h12V79" fill="#e9774c" />
      <path d="M163 125V85h36v40" fill="#18384c" />
      <path d="M170 112V91h22v21" fill="#eeb27c" />
      <path d="M167 130h37m-42 6h47" stroke="#998993" stroke-width="4" />
      <circle cx="270" cy="44" r="36" fill="#192b3e" stroke="#ef8069" stroke-width="5" />
      <circle cx="270" cy="44" r="30" fill="none" stroke="#ffc188" stroke-width="2" />
      <path
        d="M252 40h29q-1 20-9 20h-10q-9-3-10-20M281 43q12-4 8 6-1 4-10 5m-29 10h38"
        fill="#ffbe72"
        stroke="#ffbe72"
        stroke-width="3"
      />
      <path
        class="diner-steam"
        d="M261 35q4-3 0-7t0-7m10 14q4-3 0-7t0-7"
        stroke="#ffca91"
        fill="none"
        stroke-width="2"
      />
      <path d="M219 119h31l17-17h39l15 12 24 7v15H217" fill="#3ba5a0" />
      <path d="M259 117l11-12h31l10 12" fill="#233948" />
      <path d="M286 102v17m-67 4h123" stroke="#8cd2c2" stroke-width="3" />
      <path d="M217 130h10m108 0h12" stroke="#ffcd74" stroke-width="6" />
      <For each={[245, 319]}>
        {(x) => <circle cx={x} cy="136" r="9" stroke="#172632" stroke-width="5" fill="#dcab87" />}
      </For>
    </>
  );
}

function CityHall() {
  return (
    <g>
      <path d="M259 39V4" stroke="#fbe8b6" stroke-width="2" />
      <path d="M260 5q9-4 17 0t17 0v13q-9 4-17 0t-17 0" fill="#df6251" />
      <path d="M260 11q9-4 17 0t17 0" stroke="#ffe8b5" stroke-width="3" fill="none" />
      <path d="M145 125V77h221v48" fill="#b46b52" />
      <path d="M141 77h229" stroke="#efbc7c" stroke-width="5" />
      <path d="M227 72V53a32 32 0 0 1 64 0v19" fill="#448480" />
      <path d="M229 51q1-23 27-29-12 8-11 30m20-30q13 6 15 30h-11" fill="#63b3a0" />
      <path d="M223 54h72v18h-72z" fill="#cf8c5c" />
      <path d="M220 53h78" stroke="#ffdc96" stroke-width="4" />
      <path d="M178 125V76h162v49" fill="#623f3e" />
      <For each={[151, 165, 345, 359]}>
        {(x) => <path d={`M${x} 85v32`} stroke="#ffcf80" stroke-width="6" stroke-dasharray="9 5" />}
      </For>
      <For each={[184, 209, 234, 276, 301, 326]}>
        {(x) => (
          <g transform={`translate(${x} 78)`}>
            <path d="M-1 0h12v46H-1z" fill="#dda362" />
            <path d="M0 0h6v46H0zM-4 0h17v6H-4zm0 41h17v5H-4z" fill="#ffdfa1" />
          </g>
        )}
      </For>
      <path d="M248 124V98a11 11 0 0 1 22 0v26" fill="#f3ac58" />
      <path d="M259 90v34m-11-25h22" stroke="#a35a40" stroke-width="2" />
      <path d="M168 77l91-29 91 29v4H168z" fill="#ffda91" />
      <path d="M191 74l68-21 68 21z" fill="#bc714b" />
      <circle cx="259" cy="65" r="8" fill="#ffe5ae" />
      <path d="M259 59v6l4 2" stroke="#523949" stroke-width="2" fill="none" />
      <path d="M173 123h172l21 14H152" fill="#bc8563" />
      <path d="M171 124h176m-183 5h190m-197 5h204" stroke="#ffda93" stroke-width="3" />
      <For each={[142, 372]}>
        {(x) => (
          <g transform={`translate(${x} 123)`}>
            <path d="M0 15v-25" stroke="#935144" stroke-width="5" />
            <path d="M0 1Q-31-1-12-34Q1-60 12-34Q32-1 0 1" fill="#27656b" />
            <path d="M-10-12q-10-8 1-24 13-21 17 5l-6 15" fill="#569788" />
          </g>
        )}
      </For>
      <path d="M103 140h286" stroke="#e9b470" stroke-width="2" />
    </g>
  );
}

export function CityBanner(props: { scene: Scene; eyebrow: string; title: string; description: string }) {
  return (
    <header class="city-banner">
      <svg viewBox="0 0 400 160" aria-hidden="true" preserveAspectRatio="xMaxYMid slice">
        <CityBackdrop scene={props.scene} />
        <Switch>
          <Match when={props.scene === "market"}>
            <Warehouse />
          </Match>
          <Match when={props.scene === "school"}>
            <Institute />
          </Match>
          <Match when={props.scene === "office"}>
            <Highrise />
          </Match>
          <Match when={props.scene === "hall"}>
            <CityHall />
          </Match>
          <Match when={props.scene === "diner"}>
            <Diner />
          </Match>
        </Switch>
      </svg>
      <div>
        <span>{props.eyebrow}</span>
        <h1>{props.title}</h1>
        <p>{props.description}</p>
      </div>
    </header>
  );
}

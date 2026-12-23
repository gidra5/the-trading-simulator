import { For, Match, Show, Switch } from "solid-js";
import type { Borough } from "../../economy/metropolis";

const ink = "#142a39";
const portraits = {
  riverside: { sun: "#ffd48b", sky: "#69b9b1", city: "#409391", skin: "#e5a06c", shade: "#b66247", light: "#ffbd87" },
  foundry: { sun: "#ffe6b4", sky: "#e69462", city: "#cb6e4b", skin: "#a65b40", shade: "#723b33", light: "#cb7852" },
  uptown: { sun: "#ffebbb", sky: "#e3b1a2", city: "#bf8180", skin: "#f6ba8b", shade: "#d28265", light: "#ffdaac" },
  heights: { sun: "#fff2bc", sky: "#98b6cc", city: "#7294b1", skin: "#e79f7a", shade: "#b96e5c", light: "#ffcf9f" },
};

// Four neighborhood posters in a common frame. Their skyline, work clothes and
// silhouettes remain recognizable when the illustration shrinks into the inbox.
export function NeighborPortrait(props: { borough: Borough }) {
  const b = () => props.borough;
  const colors = () => portraits[b()];
  const lady = () => b() === "riverside" || b() === "uptown";
  return (
    <svg aria-hidden="true" viewBox="0 0 160 160" class="neighbor-portrait" fill={ink}>
      <rect width="160" height="160" fill={colors().sky} />
      <circle cx="87" cy="75" r="63" fill={colors().sun} />
      <path d="M0 39h28l-3-7h25l11 9H0m109 15h51V43h-20l-8 9h-18Z" fill="#fff5ce" opacity=".8" />
      <g fill={colors().city}>
        <Switch>
          <Match when={b() === "riverside"}>
            <path d="M0 92h21V50h6v42h9V76h4v16h84V79h7V61h4v18h10V67h15v93H0Z" />
            <path d="M0 74l24-17 42 17m65-8 29 15" stroke={colors().city} stroke-width="3" fill="none" />
            <path d="M0 111h27m108-4h25M4 123h82" stroke="#aad7c5" stroke-width="4" />
          </Match>
          <Match when={b() === "foundry"}>
            <path d="M0 78l13-8 2-31h9l2 36 12-8v13h76l3-36h7l4 38 18-11v10l14-10v89H0Z" />
            <path d="M8 92h48m62 1h44M4 103h48" stroke={colors().sun} stroke-width="6" stroke-dasharray="6 4" />
            <path d="M19 34Q7 30 9 23Q0 22-4 18" fill="none" stroke="#fff1d2" stroke-width="8" opacity=".65" />
          </Match>
          <Match when={b() === "uptown"}>
            <path d="M0 70h12V52h11v18h6V60h20v48H0m113 0V64h10v13h6V46h14v10h6V32h11v84Z" />
            <path
              d="M4 94a15 15 0 1 1 29-8 12 12 0 1 1 4 22h90a13 13 0 1 1 7-25 16 16 0 1 1 24 4l8 40H-9Z"
              fill="#537b73"
            />
          </Match>
          <Match when={b() === "heights"}>
            <path d="M0 68h16V45h4V34h4V16h2v18h5v11h5v23h16v45h67V49h9V33h8V20h3v13h7v16h6v-8h8v90H0Z" />
            <path
              d="M17 56h18m92 3h26M2 85h29m103 3h26"
              stroke={colors().sun}
              stroke-width="17"
              stroke-dasharray="2 4"
            />
          </Match>
        </Switch>
      </g>
      <path d="M0 154h160" stroke={ink} stroke-width="42" opacity=".18" />
      <g transform={b() === "foundry" || b() === "uptown" ? "translate(160) scale(-1 1)" : ""}>
        <Switch>
          <Match when={b() === "riverside"}>
            <path d="M44 76Q30 74 31 60Q18 57 21 43Q19 27 38 25Q44 13 58 22Q91 5 113 38Q132 56 119 95Q105 122 42 107Q27 99 44 76" />
            <path d="M30 40Q38 27 49 34M35 55Q36 47 45 45" stroke="#4c4754" stroke-width="4" fill="none" />
          </Match>
          <Match when={b() === "foundry"}>
            <path d="M39 61Q33 22 77 19Q123 18 123 67L111 95 64 105 41 82Z" />
          </Match>
          <Match when={b() === "uptown"}>
            <path d="M27 88Q31 75 34 48Q40 13 79 16Q122 13 124 59Q122 84 138 92Q129 119 74 105Q34 118 19 96Z" />
            <path d="M36 58Q29 88 25 93Q29 97 36 98L46 65Z" fill="#394554" />
          </Match>
          <Match when={b() === "heights"}>
            <path d="M37 68Q30 30 73 22Q118 15 123 60L113 87 49 98Z" fill="#756962" />
          </Match>
        </Switch>
        <path d="M63 84L96 97 99 119 122 132 89 155 43 123 58 110Z" fill={colors().skin} />
        <path d="M61 94Q69 109 96 113L98 124 60 112Z" fill={colors().shade} />
        <path d="M29 166L27 135Q33 119 59 112Q76 127 101 114Q131 123 137 142L143 168Z" />
        <Switch>
          <Match when={b() === "riverside"}>
            <path
              d="M13 160Q14 129 33 122L57 110Q62 121 78 128Q97 126 100 112L116 119Q134 122 144 160Z"
              fill="#fff2ce"
            />
            <path d="M28 153l10-17-2 24H23m86-36 12-2-2 38h-8Z" fill="#decbb5" />
            <path d="M41 160l1-42 9-5 2 24h52l-2-23 10 5 8 41Z" fill="#ba4831" />
            <path d="M47 148h64" stroke="#e68051" stroke-width="4" />
            <path d="M59 106l20 21-14 3-13-19m44 1L83 127l16 4 7-15" fill="#e36141" />
          </Match>
          <Match when={b() === "foundry"}>
            <path d="M10 160Q17 128 35 123L56 108 81 129 100 111 121 123Q146 130 154 160Z" fill="#395f79" />
            <path d="M32 126l17-10 7 28h55l1-25 15 8 9 33H32Z" fill="#203d51" />
            <path d="M49 109l9-4q2 13 22 21l-18 17Zm58 2-8-4q0 12-16 20l16 11Z" fill="#6794ac" />
            <path d="M25 160l4-22 8 22m97-26-12 26h21Z" fill="#25495d" />
            <path d="M40 143h17m52 0h18" stroke="#e9b05f" stroke-width="4" />
            <circle cx="83" cy="151" r="4" fill="#f3c26f" />
          </Match>
          <Match when={b() === "uptown"}>
            <path d="M13 160Q14 132 43 120L58 109 81 140 99 110 112 118Q140 129 148 160Z" fill="#32978f" />
            <path d="M26 160l10-22 1 22m75 0 8-29 7 29" fill="#227778" />
            <path d="M46 118l10-13 25 34-24-9Zm63-2-9-10-19 33 23-10Z" fill="#fff0d6" />
            <path d="M81 139v21" stroke="#1b6068" stroke-width="3" />
            <path d="M110 135l3 5 5 2-5 3-3 5-2-5-6-3 6-2Z" fill="#ffcf63" />
          </Match>
          <Match when={b() === "heights"}>
            <path d="M9 160Q11 132 39 121L59 109 78 128 100 110 127 120Q151 130 153 160Z" fill="#8d513e" />
            <path d="M57 112l22 17 20-16-2 47H60Z" fill="#ffebc4" />
            <path d="M70 127h20l-6 10 6 23H72l4-23Z" fill="#257572" />
            <path d="M54 109l10 51-23-18 6-10-12-9Zm52 1-13 50 27-20-6-9 12-9Z" fill="#bd7350" />
            <path d="M20 160l11-20 1 20m108 0-13-18 2 18" fill="#763b33" />
          </Match>
        </Switch>
        <path
          d="M50 68Q42 36 83 29Q115 26 116 62L113 85Q111 96 98 105Q91 112 79 108Q65 104 56 88L48 84Q39 81 41 70Q43 63 50 68Z"
          fill={colors().skin}
        />
        <path d="M51 67Q41 66 44 76L51 84 57 84 63 96Q57 81 61 74Q57 54 74 43L46 46Z" fill={colors().shade} />
        <path d="M67 52Q74 37 96 39L109 45 112 58 99 55 94 59 88 58 80 54Z" fill={colors().light} />
        <path d="M89 64l-1 16 9 1-4-10Z" fill={colors().light} />
        <path d="M86 82q5 3 10-1l-5-1-3-3Z" fill={colors().shade} />
        <path d="M80 99Q82 96 91 98L96 96Q94 103 85 102Z" fill={colors().light} />
        <path d="M70 80L64 78 66 74 77 75 79 79m24-2 9-3-2 6-6 1" fill="#c95349" opacity=".33" />
        <Show when={lady()}>
          <path d="M68 65L64 63Q73 62 77 64L80 67 70 67Z" />
          <path d="M98 67Q102 63 108 64L112 63 108 67Z" />
        </Show>
        <path
          d="M64 59Q71 53 81 58M99 58Q105 54 110 58"
          stroke={ink}
          stroke-width={lady() ? 3 : 4}
          fill="none"
          stroke-linecap="round"
        />
        <ellipse cx="74" cy="68" rx="3.2" ry="3.7" />
        <ellipse cx="104" cy="68" rx="3" ry="3.7" />
        <circle cx="75" cy="67" r="1" fill="#fffbe7" />
        <circle cx="105" cy="67" r="1" fill="#fffbe7" />
        <path d="M78 88Q88 91 100 86Q90 101 78 88Z" fill={lady() ? "#a03734" : ink} />
        <path d="M81 89Q88 90 98 87L95 90 86 91Z" fill="#ffedcd" />
        <Switch>
          <Match when={b() === "riverside"}>
            <path d="M43 69Q33 29 79 18Q118 20 123 60L108 51Q96 44 93 37Q83 52 65 51L56 70Z" />
            <path d="M39 68Q36 29 74 21Q103 15 118 39L121 50Q95 25 67 40Q50 48 48 65Z" fill="#c94836" />
            <path d="M72 30Q64 7 41 10Q41 28 72 30L86 29Q97 15 88 7Q74 12 72 30Z" fill="#e45d3f" />
            <For
              each={[
                [45, 50],
                [55, 38],
                [69, 32],
                [85, 28],
                [101, 30],
                [111, 35],
                [53, 18],
                [82, 16],
              ]}
            >
              {([cx, cy]) => <circle cx={cx} cy={cy} r="2.4" fill="#fff3cd" />}
            </For>
            <circle cx="50" cy="85" r="6" stroke="#ffd076" stroke-width="3" fill="none" />
          </Match>
          <Match when={b() === "foundry"}>
            <path
              d="M52 68L58 72Q64 92 77 91L88 94 102 89 113 79 112 92Q108 109 92 114L74 109Q56 99 52 68Z"
              fill="#37404a"
            />
            <path d="M57 76L65 86 66 93 73 99 81 109Q58 98 57 76Z" fill="#b9b2a1" />
            <path d="M72 90Q86 78 94 84Q104 83 108 90L94 89 89 87 85 89Z" fill="#363944" />
            <path d="M36 59L40 38Q45 13 78 11Q109 10 122 39L120 48Z" fill="#325977" />
            <path d="M41 43Q50 16 75 15Q64 26 64 42Z" fill="#62859a" />
            <path d="M81 17L85 42m16-24 8 20" fill="none" stroke="#17374e" stroke-width="2.5" />
            <path d="M37 49L110 37 124 42Q111 48 55 57L39 64Z" fill="#d39751" />
            <path d="M59 53Q111 34 137 44Q130 56 89 53Z" fill="#19384e" />
          </Match>
          <Match when={b() === "uptown"}>
            <path d="M39 68L41 49Q56 29 83 28Q119 26 122 62L108 53 102 39Q86 53 66 50L55 70Z" />
            <path d="M51 41L37 15Q76 1 111 11L114 38Q84 25 51 41Z" fill="#fff4dd" />
            <path d="M43 27Q77 12 113 21" stroke="#3b8f89" stroke-width="5" fill="none" />
            <path d="M53 62L40 61M83 64Q88 61 93 64M115 62L122 58" stroke="#2b3846" stroke-width="3" fill="none" />
            <For each={[71, 104]}>
              {(x) => (
                <g transform={`translate(${x} 67)`}>
                  <circle r="12" stroke="#2b3846" stroke-width="3" fill="#f9edce" fill-opacity=".09" />
                  <path d="M-8-3l6-5" stroke="#fff7d9" stroke-width="2" fill="none" />
                </g>
              )}
            </For>
            <circle cx="50" cy="83" r="4" fill="#ffedce" />
          </Match>
          <Match when={b() === "heights"}>
            <path d="M61 53L54 77 47 67 41 52Z" fill="#cbc3a8" />
            <path d="M69 94Q77 80 90 84Q103 80 111 93L97 91 90 88Q82 91 69 94Z" fill="#725141" />
            <path d="M70 91Q78 82 88 85L83 88Z" fill="#d2b185" />
            <path d="M32 50Q18 32 41 25L75 11Q95 8 115 18L132 32Q142 37 134 45L40 57Z" fill="#cf7f26" />
            <path d="M43 28L81 14Q96 8 117 28L52 39Z" fill="#f9bc51" />
            <path d="M36 46L129 29 130 43 39 57Z" />
            <path d="M38 48L128 32M44 53L128 38" stroke="#f6db92" stroke-width="6" stroke-dasharray="6 6" fill="none" />
            <path d="M57 53Q110 36 145 41Q140 50 117 52L84 51Z" />
            <path d="M90 35l8-5 8 2-2 10-5 4-7-3Z" fill="#f5be59" />
          </Match>
        </Switch>
      </g>
    </svg>
  );
}

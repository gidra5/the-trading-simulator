import { Hint, HintHost } from "../ui-kit/Hint";
import { Changes } from "../ui-kit/Changes";
import { AttentionPip } from "../ui-kit/AttentionPip";
import { boroughOf, boroughs, newMetropolis } from "../economy/metropolis";
import { CityPoster, Skyline } from "../ui-kit/CityPoster";
import { NeighborhoodGallery } from "../components/game/Neighbors";
import { CityBanner } from "../ui-kit/CityBanner";
import { Notice } from "../ui-kit/Notice";
import { landAt } from "../economy/terrain";
import { forecast } from "../economy/weather";
import { worldId } from "../economy/world";
import { createMapCamera } from "../ui-kit/mapCamera";
import { Workshop } from "../ui-kit/Workshop";
import { CityLandmark } from "../ui-kit/CityLandmark";
import { CityTree, Fountain, Institute, Office, PocketPark, WalkUp } from "../ui-kit/CivicBuildings";
import { BoroughBlock } from "../ui-kit/BoroughScenery";
import { Atmosphere, Forecast } from "../ui-kit/CityWeather";
import { StreetLife, TripTraffic } from "../ui-kit/StreetLife";
import { drawSurvey, Landscape, Scenery } from "../ui-kit/CityLandscape";
import { ConfirmDialog } from "../ui-kit/ConfirmDialog";
import { ProgressionGraph, type GraphNode } from "../ui-kit/ProgressionGraph";
import { CityMap } from "../ui-kit/CityMap";
import { buildings } from "../economy/district";
import { Resource } from "../economy/inventory";
import { newNetwork } from "../economy/logistics";
import {
  Activity,
  ChartCandlestick,
  ChartLine,
  CircleDollarSign,
  Download,
  Settings,
  Upload,
  Wallet,
  type LucideIcon,
} from "lucide-solid";
import { createMemo, createSignal, For, type JSX } from "solid-js";
import { createManualStore } from "../storage/manual";
import { createOriginPrivateFileSystemStore, originPrivateFileSystemRoot } from "../storage/originPrivateFileSystem";
import { createSaveFileStore, type SaveFileStoreStatus } from "../storage/persistence";
import { binarySerializer, jsonSerializer } from "../storage/serializers";
import { createWebFileSystemStore, webFileSystemDirectory } from "../storage/webFileSystem";
import { encodings, extensions, mimeTypes, type Store, type StoreEncoding, type StoreKind } from "../storage/interface";
import { t } from "../i18n/game";
import { Button } from "../ui-kit/Button";
import { Collapse } from "../ui-kit/Collapse";
import { Field } from "../ui-kit/Field";
import { Metric } from "../ui-kit/Metric";
import { Panel } from "../ui-kit/Panel";
import { Popover } from "../ui-kit/Popover";
import { Range } from "../ui-kit/Range";
import { PriceTrace } from "../ui-kit/PriceTrace";
import { Radio } from "../ui-kit/Radio";
import { Select } from "../ui-kit/Select";
import { TextInput } from "../ui-kit/TextInput";
import { Textarea } from "../ui-kit/Textarea";
import { Checkbox } from "../ui-kit/Checkbox";
import { Sparkline } from "../ui-kit/Sparkline";
import { paletteSwatches, themeColors } from "../ui-kit/theme";
import { Link } from "../ui-kit/Link";
import { typographyRoles, typographySizes, typographyTypes, typographyWeights } from "../ui-kit/typography";
import clsx from "clsx";
import { Divider } from "../ui-kit/Divider";
import { Dialog } from "../ui-kit/Dialog";
import { bytesToHex, formatStorageBytes } from "../utils";

const kitTabs = [
  { value: "market", label: "Market" },
  { value: "account", label: "Account" },
  { value: "economy", label: "Economy" },
  {
    value: "settings",
    label: (
      <>
        <Settings size={16} aria-hidden="true" />
        Settings
      </>
    ),
  },
] as const;
const typographyGuidelines = [
  {
    className: "font-title-primary-xl-rg",
    label: "For headings",
    text: "Trading simulator",
  },
  {
    className: "font-title-secondary-base-rg",
    label: "For titles inside larger text blocks",
    text: "The beginning of your journey",
  },
  {
    className: "font-body-primary-base-rg",
    label: "For regular text bodies",
    text: "The first thing you do is buy, then sell later",
  },
  {
    className: "font-body-secondary-sm-light",
    label: "For secondary text and subtitles",
    text: "The best game ever btw",
  },
  {
    className: "font-body-secondary-xxs-rg",
    label: "Dense labels, timestamps, and other metadata.",
    text: "1987-01-14 17:21:00, sale, 100 shares",
  },
  {
    className: "font-mono-primary-sm-rg",
    label: "For numeric and tabular data",
    text: "$104,820.25",
  },
  {
    className: "font-mono-secondary-base-rg",
    label: "For code-like text and labels",
    text: "const foo = 123",
  },
] as const;

type TypographyRole = (typeof typographyRoles)[number];
type TypographyType = (typeof typographyTypes)[number];
type TypographySize = (typeof typographySizes)[number];
type TypographyWeight = (typeof typographyWeights)[number];

const typographyColumns = typographyRoles.flatMap((role, roleIndex) =>
  typographyTypes.flatMap((type, typeIndex) =>
    typographyWeights.map((weight, weightIndex) => ({
      role,
      roleIndex,
      type,
      typeIndex,
      weight,
      weightIndex,
    })),
  ),
);
const typographyGridTemplateColumns = `5rem repeat(${typographyColumns.length}, 10rem)`;
const typographyRoleSpan = typographyTypes.length * typographyWeights.length;
const typographyTypeSpan = typographyWeights.length;

const typographyWeightLabels: Record<TypographyWeight, string> = {
  bold: "Bold",
  semi: "Semi",
  rg: "Regular",
  light: "Light",
};
const typographySizeLabels: Record<TypographySize, string> = {
  xxl: "XXL",
  xl: "XL",
  lg: "LG",
  base: "Base",
  sm: "SM",
  xs: "XS",
  xxs: "XXS",
};
const typographySampleText: Record<TypographyRole, string> = {
  title: "Aa",
  body: "Trade",
  mono: "123.45",
};
const typographyClassName = (
  role: TypographyRole,
  type: TypographyType,
  size: TypographySize,
  weight: TypographyWeight,
): string => `font-${role}-${type}-${size}-${weight}`;

const iconSamples: readonly { Icon: LucideIcon; label: string; toneClass: string }[] = [
  { Icon: Activity, label: "Activity", toneClass: "text-accent-primary" },
  { Icon: ChartCandlestick, label: "Candlestick", toneClass: "text-success" },
  { Icon: ChartLine, label: "Trend", toneClass: "text-warning" },
  { Icon: Wallet, label: "Wallet", toneClass: "text-text-primary" },
  { Icon: CircleDollarSign, label: "Capital", toneClass: "text-accent-secondary" },
  { Icon: Settings, label: "Settings", toneClass: "text-text-secondary" },
] as const;

const collapseSamples = [
  {
    value: "market",
    title: "Market tools",
    content: "Compact controls for switching charts, heatmaps, and live order book views.",
  },
  {
    value: "risk",
    title: "Risk checks",
    content: "Account summaries keep available cash, exposure, leverage, and liquidation state nearby.",
  },
  {
    value: "storage",
    title: "Storage flow",
    content: "Save stores can resolve automatically or target a specific browser storage backend.",
  },
] as const;

const saveStorageOptions: readonly { label: string; value: StoreKind }[] = [
  { value: "manual", label: "Manual file" },
  { value: "file-system", label: "File System API" },
  { value: "opfs", label: "OPFS" },
];
const resolverStorageOptions: readonly { label: string; value: string }[] = [
  { value: "auto", label: "Auto" },
  ...saveStorageOptions,
];

const saveStoreStatusLabels: Record<SaveFileStoreStatus, string> = {
  available: "Available",
  denied: "Denied",
  error: "Error",
  "not-supported": "Not supported",
  pending: "Pending",
};
const saveStoreStatusClasses: Record<SaveFileStoreStatus, string> = {
  available: "text-success",
  denied: "text-danger",
  error: "text-danger",
  "not-supported": "text-text-secondary",
  pending: "text-warning",
};

const sampleSavePayload = `Trader: Demo Trader
Cash: 104820.25
Pair: SIM/USD
Open orders: 3`;

const parseSaveStorage = (value: string): StoreKind => {
  const option = saveStorageOptions.find((option) => option.value === value);

  return option?.value ?? "manual";
};

const parseResolverPreference = (value: string): StoreKind | null => {
  if (value === "auto") return null;

  return parseSaveStorage(value);
};

const saveStorageLabel = (value: StoreKind): string =>
  saveStorageOptions.find((option) => option.value === value)?.label ?? saveStorageOptions[0].label;

const unknownErrorMessage = (error: unknown): string => (error instanceof Error ? error.message : "Unknown error");

type SaveFileBlobPart = string | ArrayBuffer;

const textEncoder = new TextEncoder();

const savePayloadSerializers = {
  binary: binarySerializer,
  json: jsonSerializer,
} as const satisfies Record<StoreEncoding, { serialize<T>(data: T): SaveFileBlobPart }>;

const saveSerializerLabel = (encoding: StoreEncoding): string => t(`storage.serializer.${encoding}` as const);

const replaceFileExtension = (fileName: string, extension: string): string => {
  const fallbackName = "trading-simulator-save";
  const name = fileName.trim() || fallbackName;
  const lastDirectorySeparatorIndex = Math.max(name.lastIndexOf("/"), name.lastIndexOf("\\"));
  const extensionIndex = name.lastIndexOf(".");

  if (extensionIndex > lastDirectorySeparatorIndex) {
    return `${name.slice(0, extensionIndex)}.${extension}`;
  }

  return `${name}.${extension}`;
};

const parseStoreEncoding = (value: string): StoreEncoding => {
  const encoding = encodings.find((encoding) => encoding === value);

  return encoding ?? "json";
};

const encodedPayload = (payload: string, encoding: StoreEncoding): SaveFileBlobPart =>
  savePayloadSerializers[encoding].serialize(payload);

const encodedPayloadByteLength = (payload: string, encoding: StoreEncoding): number => {
  const encoded = encodedPayload(payload, encoding);

  if (typeof encoded === "string") return textEncoder.encode(encoded).byteLength;
  return encoded.byteLength;
};

const encodedPayloadPreview = (payload: string, encoding: StoreEncoding): string => {
  const encoded = encodedPayload(payload, encoding);

  if (typeof encoded === "string") return encoded;

  return bytesToHex(new Uint8Array(encoded));
};

const sampleTrips: ReturnType<typeof newNetwork>["trips"] = [
  {
    path: [274, 275, 276, 277, 278, 302],
    kind: "contract",
    start: 12,
    due: 13,
    units: 4,
    good: Resource.Food,
    express: false,
    destination: 302,
  },
  {
    path: [300, 276, 275],
    kind: "commute",
    start: 12,
    due: 13,
    units: 1,
    good: null,
    express: false,
    destination: 275,
  },
];

function InteractionSamples() {
  const [open, setOpen] = createSignal(false);
  const [result, setResult] = createSignal("No response yet");
  const [selected, select] = createSignal("survey");
  const nodes: GraphNode[] = [
    {
      id: "survey",
      title: "Survey",
      group: "Public works",
      requires: [],
      status: "complete",
      cost: "10 pts",
    },
    {
      id: "roads",
      title: "Roads",
      group: "Public works",
      requires: ["survey"],
      status: "available",
      cost: "20 pts",
    },
    {
      id: "station",
      title: "Station",
      group: "Public works",
      requires: ["survey"],
      status: "accessible",
      cost: "50 pts",
      progress: 0.6,
    },
    {
      id: "terminal",
      title: "Rail terminal",
      group: "Public works",
      requires: ["roads", "station"],
      status: "planned",
      cost: "75 pts",
      badge: "#1",
    },
    {
      id: "ports",
      title: "River port",
      group: "Public works",
      requires: ["terminal"],
      status: "inaccessible",
      cost: "120 pts",
    },
  ];
  return (
    <>
      <Panel title="ConfirmDialog" bodyClass="flex items-center flex-wrap gap-3">
        <Button onClick={() => setOpen(true)}>Open confirmation</Button>
        <output>{result()}</output>
        <ConfirmDialog
          open={open()}
          title="Discard draft?"
          message="Your saved plan will stay available."
          confirmLabel="Discard"
          danger
          onResult={(confirmed) => {
            setOpen(false);
            setResult(confirmed ? "Confirmed" : "Cancelled");
          }}
        />
      </Panel>
      <Panel title="ProgressionGraph" bodyClass="grid grid-cols-1 gap-3">
        <ProgressionGraph label="Sample progression" nodes={nodes} selectedId={selected()} onSelect={select} />
        <output>Selected · {nodes.find((node) => node.id === selected())!.title}</output>
      </Panel>
    </>
  );
}

const tileGrid = "grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-3";
function Tile(props: { label: string; top: number; children: JSX.Element }) {
  return (
    <figure class="m-0 rounded bg-surface-secondary p-2 text-center">
      <svg
        class="mx-auto block w-full max-w-48"
        viewBox={`-112 -${props.top} 224 ${props.top + 60}`}
        role="img"
        aria-label={props.label}
      >
        <path d="M-100 0L0-50 100 0 0 50Z" fill="#9abb69" stroke="#cfdf9a" stroke-width="2" />
        {props.children}
      </svg>
      <figcaption class="font-body-primary-xs-semi">{props.label}</figcaption>
    </figure>
  );
}

function BuildingSamples() {
  const [active, setActive] = createSignal(true);
  const [level, setLevel] = createSignal(2);
  const [stage, setStage] = createSignal(3);
  const variants = [0, 1, 2, 3];
  return (
    <>
      <Panel title="Workshop" bodyClass="grid gap-3">
        <div class="flex flex-wrap items-center gap-5">
          <Field label="Running" class="inline-flex items-center gap-2">
            <Checkbox checked={active()} onChange={(event) => setActive(event.currentTarget.checked)} />
          </Field>
          <Field label={t("city.level", { level: level() })}>
            <Range min={1} max={3} value={level()} onChange={setLevel} />
          </Field>
        </div>
        <div class={tileGrid}>
          <For each={buildings}>
            {(kind) => (
              <Tile label={t(`building.${kind}`)} top={158}>
                <Workshop kind={kind} active={active()} level={level()} />
              </Tile>
            )}
          </For>
        </div>
      </Panel>
      <Panel title="CityLandmark" bodyClass="grid gap-3">
        <Field label={`Stage ${stage()} of 3`} class="max-w-48">
          <Range min={1} max={3} value={stage()} onChange={setStage} />
        </Field>
        <div class={tileGrid}>
          <For each={boroughs}>
            {(borough) => (
              <Tile label={t(`borough.landmark.${borough}`)} top={272}>
                <CityLandmark borough={borough} stage={stage()} />
              </Tile>
            )}
          </For>
        </div>
      </Panel>
      <Panel title="CivicBuildings" bodyClass={tileGrid}>
        <Tile label="Fountain" top={150}>
          <Fountain />
        </Tile>
        <Tile label="City tree" top={150}>
          <CityTree />
        </Tile>
        <Tile label="Pocket park" top={150}>
          <PocketPark />
        </Tile>
        <Tile label="Institute" top={150}>
          <Institute />
        </Tile>
        <Tile label="Office" top={150}>
          <Office />
        </Tile>
        <For each={variants}>
          {(color) => (
            <Tile label={`Walk-up ${color + 1}`} top={150}>
              <WalkUp color={color} />
            </Tile>
          )}
        </For>
      </Panel>
      <Panel title="BoroughScenery" bodyClass="grid gap-3">
        <For each={boroughs.filter((borough) => borough !== "riverside")}>
          {(borough) => (
            <div class={tileGrid}>
              <For each={variants}>
                {(variant) => (
                  <Tile label={`${t(`borough.${borough}`)} · ${variant + 1}`} top={192}>
                    <BoroughBlock borough={borough} variant={variant} tree="#tree-kit-land" />
                  </Tile>
                )}
              </For>
            </div>
          )}
        </For>
      </Panel>
    </>
  );
}

const sampleLand = (i: number) => landAt(117, i);
function SceneSamples() {
  let street!: SVGSVGElement;
  let terrain!: SVGSVGElement;
  const traffic = createMapCamera(() => street);
  traffic.zoomBy(1.9);
  const camera = createMapCamera(() => terrain);
  camera.focus(worldId(13, 20));
  const survey = createMemo(() => drawSurvey(camera, sampleLand, 117, boroughs));
  const roads = new Set([274, 275, 276, 277, 278, 279, 252, 300]);
  const [progress, setProgress] = createSignal(45);
  const [bridge, setBridge] = createSignal(true);
  const [paused, setPaused] = createSignal(false);
  const conditions = Array.from({ length: 16 }, (_, index) => forecast(117, index * 12, "classic"));
  const skies = [...new Set(conditions.map((weather) => weather.sky))];
  const [sky, setSky] = createSignal<(typeof skies)[number]>("showers");
  const weather = () => conditions.find((condition) => condition.sky === sky())!;
  return (
    <>
      <Panel title="CityWeather" bodyClass="grid gap-3">
        <Radio
          class="flex-wrap"
          options={skies.map((value) => ({ value, label: t(`weather.${value}`) }))}
          value={sky()}
          onChange={setSky}
        />
        <Field label="Pause weather" class="inline-flex items-center gap-2">
          <Checkbox checked={paused()} onChange={(event) => setPaused(event.currentTarget.checked)} />
        </Field>
        <div class="mx-auto w-full max-w-2xl overflow-hidden rounded">
          <div
            class="city-view"
            style={{ height: "clamp(280px, 33vw, 350px)", background: "linear-gradient(#406785, #d49461)" }}
          >
            <div class="absolute inset-x-0 bottom-0 text-surface-body">
              <Skyline />
            </div>
            <Atmosphere sky={sky()} paused={paused()} />
            <Forecast conditions={weather()} />
          </div>
        </div>
      </Panel>
      <Panel title="StreetLife" bodyClass="grid gap-3">
        <Field label={`Trip progress · ${progress()}%`}>
          <Range min={0} max={100} value={progress()} onChange={setProgress} />
        </Field>
        <svg
          ref={street}
          viewBox={traffic.view()}
          class="w-full rounded bg-surface-secondary"
          style={{ height: "clamp(210px, 35vw, 360px)" }}
          aria-label="Roads, planned streets, commuters and deliveries"
          role="img"
        >
          <StreetLife
            camera={traffic}
            residents={180}
            roads={roads}
            plans={new Set([253, 254, 255])}
            stations={[280]}
            glow="#ffdd8a40"
          />
          <TripTraffic
            id="-kit-street"
            origin={traffic.origin()}
            cycle={12}
            progress={progress() / 100}
            trips={sampleTrips}
            inspect={276}
            land={sampleLand}
            roads={roads}
            occupied={() => false}
          />
          <use href="#paths-kit-street" />
        </svg>
      </Panel>
      <Panel title="CityLandscape" bodyClass="grid gap-3">
        <Field label="Bridge" class="inline-flex items-center gap-2">
          <Checkbox checked={bridge()} onChange={(event) => setBridge(event.currentTarget.checked)} />
        </Field>
        <svg
          ref={terrain}
          class="w-full rounded"
          style={{ height: "clamp(240px, 36vw, 420px)" }}
          viewBox={camera.view()}
          aria-label="River valley and terrain"
          role="img"
        >
          <Landscape id="-kit-land" camera={camera} land={sampleLand} survey={survey()} bridge={bridge()} />
          <For each={camera.visible()}>
            {(i) => (
              <g transform={camera.position(i).at}>
                <Scenery
                  id="-kit-land"
                  terrain={sampleLand(i)}
                  variant={i % 81}
                  borough={boroughOf(i)}
                  stage={1}
                  metro={false}
                  hospital={false}
                />
              </g>
            )}
          </For>
        </svg>
      </Panel>
    </>
  );
}

export default function UiKitPage() {
  const [activeTab, setActiveTab] = createSignal<(typeof kitTabs)[number]["value"]>("market");
  const [showNotice, setShowNotice] = createSignal(true);
  const [heatmapEnabled, setHeatmapEnabled] = createSignal(true);
  const [histogramEnabled, setHistogramEnabled] = createSignal(false);
  const [language, setLanguage] = createSignal("en");
  const [isDialogOpen, setIsDialogOpen] = createSignal(false);
  const [hoverPopoverOpen, setHoverPopoverOpen] = createSignal(false);
  const [popoverOpen, setPopoverOpen] = createSignal(false);
  const [rangeValue, setRangeValue] = createSignal(40);
  const [volume, setVolume] = createSignal(70);
  const [saveFileName, setSaveFileName] = createSignal("trading-simulator-save.json");
  const [saveStorage, setSaveStorage] = createSignal<StoreKind>("manual");
  const [saveEncoding, setSaveEncoding] = createSignal<StoreEncoding>("json");
  const [savePayload, setSavePayload] = createSignal(sampleSavePayload);
  const [saveFileStatus, setSaveFileStatus] = createSignal("No file loaded");
  const [webDirectory, setWebDirectory] = createSignal<Awaited<ReturnType<typeof webFileSystemDirectory>>>(null);
  const [opfsDirectory, setOpfsDirectory] = createSignal<Awaited<ReturnType<typeof originPrivateFileSystemRoot>>>(null);
  const [resolverFileName, setResolverFileName] = createSignal("resolved-trading-simulator-save.json");
  const [resolverPreference, setResolverPreference] = createSignal<StoreKind | null>(null);
  const [resolverEncoding, setResolverEncoding] = createSignal<StoreEncoding>("json");
  const [resolverPayload, setResolverPayload] = createSignal(sampleSavePayload);
  const [resolverStatus, setResolverStatus] = createSignal<string | null>(null);
  const selectedSaveFormatLabel = createMemo(() => saveSerializerLabel(saveEncoding()));
  const selectedSaveStorageLabel = createMemo(() => saveStorageLabel(saveStorage()));
  const saveEncodingOptions = createMemo(() =>
    encodings.map((encoding) => ({ value: encoding, label: saveSerializerLabel(encoding) })),
  );
  const savePreview = createMemo(() => encodedPayloadPreview(savePayload(), saveEncoding()));
  const saveByteLength = createMemo(() => encodedPayloadByteLength(savePayload(), saveEncoding()));
  const saveFileSerializer = createMemo(() => savePayloadSerializers[saveEncoding()]);
  const resolvedSaveFileStore = createSaveFileStore<string>({
    name: resolverFileName,
    preference: resolverPreference,
    encoding: resolverEncoding,
  });
  const resolverPreferenceLabel = createMemo(() => {
    const preference = resolverPreference();

    return preference ? saveStorageLabel(preference) : "Auto";
  });
  const resolverActiveLabel = createMemo(() => {
    const active = resolvedSaveFileStore.active();

    return active ? saveStorageLabel(active.kind) : "None";
  });
  const resolvedStore = createMemo(() => resolvedSaveFileStore.active()?.store ?? null);
  const resolverAutomaticStatus = createMemo(() => {
    const active = resolvedSaveFileStore.active();
    if (active) return `Automatically selected ${saveStorageLabel(active.kind)}`;

    if (resolvedSaveFileStore.stores().some((entry) => entry.status === "pending")) {
      return "Checking available save stores";
    }

    const preference = resolverPreference();
    return preference ? `${saveStorageLabel(preference)} is not available` : "No save store is available";
  });
  const resolverStatusText = createMemo(() => resolverStatus() ?? resolverAutomaticStatus());
  const saveFileStore = createMemo<Store<string>>(() => {
    const serializer = saveFileSerializer();

    switch (saveStorage()) {
      case "file-system":
        return createWebFileSystemStore<string, SaveFileBlobPart>({
          directory: () => {
            const directory = webDirectory();
            if (!directory) {
              throw new Error("File System Access directory is not initialized");
            }

            return directory;
          },
          name: saveFileName,
          serializer,
        });
      case "opfs":
        return createOriginPrivateFileSystemStore<string, SaveFileBlobPart>({
          directory: () => {
            const directory = opfsDirectory();
            if (!directory) {
              throw new Error("Origin Private File System is not initialized");
            }

            return directory;
          },
          name: saveFileName,
          serializer,
        });
      case "manual":
        return createManualStore<string, SaveFileBlobPart>({
          name: saveFileName,
          serializer,
        });
    }
  });

  const ensureWebDirectory = async (): Promise<void> => {
    if (webDirectory()) return;

    const directory = await webFileSystemDirectory();
    if (!directory) {
      throw new Error("File System Access directory is not available");
    }

    setWebDirectory(directory);
  };

  const ensureOpfsDirectory = async (): Promise<void> => {
    if (opfsDirectory()) return;

    const directory = await originPrivateFileSystemRoot();
    if (!directory) {
      throw new Error("Origin Private File System is not available in this browser");
    }

    setOpfsDirectory(directory);
  };

  const selectedSaveFileStore = async (): Promise<Store<string>> => {
    switch (saveStorage()) {
      case "file-system":
        await ensureWebDirectory();
        break;
      case "opfs":
        await ensureOpfsDirectory();
        break;
      case "manual":
        break;
    }

    return saveFileStore();
  };

  const updateSaveStorage = (value: string): void => {
    setSaveStorage(parseSaveStorage(value));
  };

  const updateSaveEncoding = (value: string): void => {
    const encoding = parseStoreEncoding(value);

    setSaveEncoding(encoding);
    setSaveFileName((current) => replaceFileExtension(current, extensions[encoding]));
  };

  const updateResolverPreference = (value: string): void => {
    setResolverPreference(parseResolverPreference(value));
    setResolverStatus(null);
  };

  const updateResolverEncoding = (value: string): void => {
    const encoding = parseStoreEncoding(value);

    setResolverEncoding(encoding);
    setResolverFileName((current) => replaceFileExtension(current, extensions[encoding]));
    setResolverStatus(null);
  };

  const saveSampleFile = async (): Promise<void> => {
    try {
      await (await selectedSaveFileStore()).save(savePayload());
      setSaveFileStatus(`Saved ${saveFileName()} with ${selectedSaveStorageLabel()} as ${selectedSaveFormatLabel()}`);
    } catch (error) {
      setSaveFileStatus(`Save failed: ${unknownErrorMessage(error)}`);
    }
  };

  const loadSampleFile = async (): Promise<void> => {
    try {
      const saveFile = await (await selectedSaveFileStore()).load();
      if (!saveFile) {
        setSaveFileStatus("No file selected");
        return;
      }

      setSavePayload(saveFile);
      setSaveFileStatus(`Loaded ${saveFile.length} characters with ${selectedSaveStorageLabel()}`);
    } catch (error) {
      setSaveFileStatus(`Load failed: ${unknownErrorMessage(error)}`);
    }
  };

  const saveResolvedFile = async (): Promise<void> => {
    try {
      const store = resolvedStore();
      if (!store) {
        setResolverStatus("Save failed: no available store");
        return;
      }

      await store.save(resolverPayload());
      const active = resolvedSaveFileStore.active();
      setResolverStatus(
        `Saved ${resolverFileName()} with ${active ? saveStorageLabel(active.kind) : "resolved store"}`,
      );
    } catch (error) {
      setResolverStatus(`Save failed: ${unknownErrorMessage(error)}`);
    }
  };

  const loadResolvedFile = async (): Promise<void> => {
    try {
      const store = resolvedStore();
      if (!store) {
        setResolverStatus("Load failed: no available store");
        return;
      }

      const saveFile = await store.load();
      if (!saveFile) {
        setResolverStatus("No file selected");
        return;
      }

      setResolverPayload(saveFile);
      const active = resolvedSaveFileStore.active();
      setResolverStatus(
        `Loaded ${saveFile.length} characters with ${active ? saveStorageLabel(active.kind) : "resolved store"}`,
      );
    } catch (error) {
      setResolverStatus(`Load failed: ${unknownErrorMessage(error)}`);
    }
  };

  return (
    <main class="font-body-primary-base-rg min-h-screen bg-surface-body p-6 text-text-primary">
      <div class="mx-auto grid min-w-0 max-w-6xl grid-cols-1 gap-5">
        <header class="flex items-center justify-between gap-4">
          <div>
            <p class="font-body-primary-xs-semi text-text-secondary uppercase">UI Kit</p>
            <h1 class="font-title-primary-xl-bold text-text-primary">Trading Simulator Components</h1>
          </div>
          <Link href="/game">Game</Link>
        </header>

        <InteractionSamples />
        <Panel title="City map and workshops" bodyClass="overflow-hidden">
          <div class="relative mx-auto max-w-[820px] h-[470px] overflow-hidden">
            <CityMap
              mode="classic"
              seed={117}
              roads={[276, 277, 278, 279]}
              owners={
                new Map([
                  [251, { label: "Baxter Steel", color: "#75caff" }],
                  [278, { label: "Baxter Steel", color: "#75caff" }],
                ])
              }
              focus={{ i: 276 }}
              onCenter={() => {}}
              progress={0.45}
              network={{
                ...newNetwork(),
                sites: [{ i: 302, firm: "riverside", kind: "clinic" }],
                lines: [{ from: 274, to: 302, good: Resource.Food, express: false }],
                shops: { 251: { shift: "vacant", wageBand: 0, until: 0, input: {}, output: 0, batches: 0 } },
                trips: sampleTrips,
              }}
              blueprint={new Map([[298, "mill"]])}
              borough="riverside"
              ordinances={newMetropolis().ordinances}
              cycle={12}
              residents={80}
              plots={Object.fromEntries(
                buildings.map((kind, k) => [
                  [274, 275, 250, 251, 252, 297, 299, 300, 301, 253, 254, 273, 249, 272, 324][k],
                  { kind, level: 1, paused: false, paid: 0, wear: 0, gear: null, cap: null },
                ]),
              )}
              isOpen={() => true}
              publicWorks={{ metro: 1, hospital: 1, bridge: 1 }}
              open={boroughs}
              stages={{ riverside: 2, foundry: 1, uptown: 3, heights: 0 }}
              deliveries={5}
              selected={274}
              onSelect={() => {}}
              paused={false}
              preview={null}
              status={() => "running"}
            />
          </div>
        </Panel>
        <BuildingSamples />
        <SceneSamples />
        <Panel title="City poster">
          <div class="h-96">
            <CityPoster>
              <div class="w-24">
                <Skyline />
              </div>
            </CityPoster>
          </div>
        </Panel>
        <Panel title="Street portraits">
          <NeighborhoodGallery />
        </Panel>
        <Panel title="Illustrated scenes" bodyClass="grid gap-3">
          <For each={["market", "school", "office", "diner", "hall"] as const}>
            {(scene) => (
              <CityBanner scene={scene} eyebrow="Capital City" title={scene} description="Watch the city grow." />
            )}
          </For>
        </Panel>
        <Panel
          title="Notice"
          actions={
            <Button size="sm" onClick={() => setShowNotice(!showNotice())}>
              {showNotice() ? "Dismiss" : "Show notice"}
            </Button>
          }
        >
          <Notice message={showNotice() ? "Freight delivered · +$55.00" : ""} />
        </Panel>
        <Panel title="Palette">
          <div class="grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-3">
            <For each={paletteSwatches}>
              {(swatch) => (
                <div class="overflow-hidden rounded border border-border bg-surface-secondary">
                  <div style={{ background: swatch.value, height: "3.5rem" }} />
                  <div class="grid gap-1 p-3">
                    <span class="font-body-primary-sm-semi text-text-primary">{swatch.name}</span>
                    <span class="font-mono-primary-xs-rg text-text-secondary">{swatch.token}</span>
                    <span class="font-mono-primary-xs-rg text-text-secondary">{swatch.source}</span>
                    <span class="font-mono-primary-xs-rg text-text-secondary">{swatch.value}</span>
                  </div>
                </div>
              )}
            </For>
          </div>
        </Panel>

        <Panel title="Typography Guidelines">
          <div class="grid gap-3">
            <For each={typographyGuidelines}>
              {(sample) => (
                <div class="grid grid-cols-[16rem_1fr] items-baseline gap-4 border-b border-border py-2 last:border-b-0">
                  <div class="flex flex-col gap-1">
                    <span class="font-body-primary-sm-rg text-text-primary">{sample.label}</span>
                    <span class="font-mono-secondary-xs-rg text-text-secondary">{sample.className}</span>
                  </div>
                  <span class={clsx(sample.className, "text-text-primary")}>{sample.text}</span>
                </div>
              )}
            </For>
          </div>
        </Panel>

        <Panel bodyClass="min-w-0 overflow-hidden p-0" class="min-w-0" title="Typography Examples">
          <div class="max-w-full overflow-x-auto overflow-y-hidden" style={{ "scrollbar-gutter": "stable" }}>
            <div
              class="grid w-max border-solid border-2 border-border bg-surface-secondary"
              style={{ "grid-template-columns": typographyGridTemplateColumns }}
            >
              <div class="sticky left-0 z-20 row-span-3 flex items-center bg-surface-secondary px-3 py-2 font-mono-primary-xs-semi text-text-secondary uppercase">
                Size
              </div>
              <For each={typographyRoles}>
                {(role) => (
                  <div
                    class="border-solid border-b border-l border-r-0 border-t-0 border-border bg-surface-secondary px-3 py-2 text-center font-body-primary-xs-semi text-text-secondary uppercase"
                    style={{ "grid-column": `span ${typographyRoleSpan} / span ${typographyRoleSpan}` }}
                  >
                    {role}
                  </div>
                )}
              </For>
              <For each={typographyRoles}>
                {() => (
                  <For each={typographyTypes}>
                    {(type) => (
                      <div
                        class="border-solid border-b border-l border-r-0 border-t-0 border-border bg-surface-secondary px-3 py-2 text-center font-body-primary-xs-semi text-text-secondary uppercase"
                        style={{ "grid-column": `span ${typographyTypeSpan} / span ${typographyTypeSpan}` }}
                      >
                        {type}
                      </div>
                    )}
                  </For>
                )}
              </For>
              <For each={typographyColumns}>
                {(column) => (
                  <div class="border-border border-solid border-b-0 border-l border-r-0 border-t-0 bg-surface-secondary px-3 py-2 text-center font-body-primary-xs-rg text-text-secondary uppercase">
                    {typographyWeightLabels[column.weight]}
                  </div>
                )}
              </For>
              <For each={typographySizes}>
                {(size) => (
                  <>
                    <div class="sticky left-0 z-10 flex items-center border-solid border-b-0 border-x-0 border-t border-border bg-surface-secondary px-3 py-3 font-mono-primary-xs-semi text-text-secondary uppercase">
                      {typographySizeLabels[size]}
                    </div>
                    <For each={typographyColumns}>
                      {(column) => {
                        const className = typographyClassName(column.role, column.type, size, column.weight);

                        return (
                          <div
                            class={clsx(
                              "grid min-h-24 content-between border-border gap-3 bg-surface-secondary p-3",
                              "border-solid border-b-0 border-r-0 border-t border-l",
                            )}
                          >
                            <span class={`${className} text-text-primary`}>{typographySampleText[column.role]}</span>
                            <span class="break-all font-mono-primary-xxs-rg text-text-secondary">{className}</span>
                          </div>
                        );
                      }}
                    </For>
                  </>
                )}
              </For>
            </div>
          </div>
        </Panel>

        <Panel title="Icons">
          <div class="grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-3">
            <For each={iconSamples}>
              {(sample) => {
                const Icon = sample.Icon;

                return (
                  <div class="flex items-center gap-3 rounded border border-border bg-surface-secondary p-3">
                    <span
                      class={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded border border-border bg-surface-primary ${sample.toneClass}`}
                    >
                      <Icon aria-hidden="true" class="h-5 w-5" strokeWidth={1.8} />
                    </span>
                    <span class="font-body-primary-sm-semi text-text-primary">{sample.label}</span>
                  </div>
                );
              }}
            </For>
          </div>
        </Panel>

        <div class="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_22rem]">
          <Panel title="Controls">
            <div class="max-w-sm">
              <Sparkline
                values={[12000, 15000, 14000, 18000, 24000, 21000, 28000]}
                label="Weekly sales"
                color={themeColors.success}
              />
            </div>
            <div class="grid gap-4">
              <Radio class="flex-wrap" options={kitTabs} value={activeTab()} onChange={setActiveTab} />

              <div class="grid gap-2">
                <For each={collapseSamples}>
                  {(sample) => (
                    <Collapse
                      title={sample.title}
                      badge={sample.value === "risk" ? { tone: "notice", count: 2 } : null}
                    >
                      {sample.content}
                    </Collapse>
                  )}
                </For>
              </div>

              <div class="flex flex-row gap-2">
                <Link>Link</Link>
                <Divider />
                <span>Divider</span>
              </div>

              <div class="flex flex-wrap gap-2 items-center">
                <Button variant="primary">Primary</Button>
                <Button variant="primary" attention="ready">
                  Ready
                </Button>
                <Button variant="primary" attention="urgent">
                  Urgent
                </Button>
                <div class="flex items-center gap-2">
                  <AttentionPip tone="ready" /> Ready
                  <AttentionPip tone="notice" count={3} /> Notice
                  <AttentionPip tone="urgent" count={12} /> Urgent
                </div>
                <Button variant="primary" size="sm">
                  Primary
                </Button>
                <Button variant="secondary">Secondary</Button>
                <Button tooltip="Shown on hover or keyboard focus">With tooltip</Button>
                <Button variant="ghost">Ghost</Button>
                <Button variant="danger">Danger</Button>
                <Button disabled>Disabled</Button>
                <Button aria-label="Settings" variant="icon">
                  <Settings aria-hidden="true" class="h-5 w-5" strokeWidth={1.8} />
                </Button>
                <Button aria-label="Small settings" size="sm" variant="icon">
                  <Settings aria-hidden="true" class="h-4 w-4" strokeWidth={1.8} />
                </Button>
                <div class="flex items-center gap-1">
                  Hint
                  <Hint label="Skill requirements">
                    Queue a skill to add its prerequisites. Each skill tracks its own actions.
                  </Hint>
                </div>
                <Button onClick={() => setIsDialogOpen(true)}>Open Dialog</Button>
                <Popover
                  open={popoverOpen()}
                  align="start"
                  trigger={
                    <Button
                      aria-expanded={popoverOpen()}
                      aria-label="Open popover"
                      variant="secondary"
                      onClick={() => setPopoverOpen((open) => !open)}
                    >
                      Popover
                    </Button>
                  }
                  onOpenChange={setPopoverOpen}
                >
                  <div class="grid gap-3">
                    <p class="font-body-primary-sm-semi text-text-primary">Mixer</p>
                    <Field class="flex items-center justify-between gap-3" label="Master">
                      <div class="flex items-center gap-2">
                        <span class="font-mono-primary-xs-rg text-text-primary">{volume()}%</span>
                        <Range class="w-36" max={100} min={0} value={volume()} onChange={setVolume} />
                      </div>
                    </Field>
                  </div>
                </Popover>
                <Popover
                  open={hoverPopoverOpen()}
                  align="start"
                  openOnHover
                  trigger={
                    <Button aria-expanded={hoverPopoverOpen()} aria-label="Open hover popover" variant="secondary">
                      Hover Popover
                    </Button>
                  }
                  onOpenChange={setHoverPopoverOpen}
                >
                  <div class="grid gap-1">
                    <p class="font-body-primary-sm-semi text-text-primary">Hover Popover</p>
                    <p class="font-body-primary-xs-rg text-text-secondary">
                      Pointer enter opens it, pointer leave closes it.
                    </p>
                  </div>
                </Popover>
              </div>

              <div class="grid grid-cols-2 gap-3">
                <Field label="Limit price">
                  <TextInput inputMode="decimal" placeholder="1.002500" />
                </Field>
                <Field label="Order size">
                  <TextInput inputMode="decimal" placeholder="250" />
                </Field>
              </div>

              <Field class="flex items-center justify-between gap-3" label="Range">
                <div class="flex items-center gap-2 w-1/2">
                  <span class="font-mono-primary-xs-rg text-text-primary">{rangeValue()}%</span>
                  <Range class="w-52" max={100} min={0} value={rangeValue()} onChange={setRangeValue} />
                </div>
              </Field>

              <div class="grid grid-cols-2 gap-3">
                <div class="grid gap-2">
                  <Field label="Language">
                    <Select
                      options={[
                        { value: "en", label: "English" },
                        { value: "uk", label: "Ukrainian" },
                        { value: "de", label: "German" },
                      ]}
                      value={language()}
                      onChange={(event) => setLanguage(event.currentTarget.value)}
                    />
                  </Field>
                  <Button size="sm" onClick={() => setLanguage("en")}>
                    Reset language
                  </Button>
                </div>
                <div class="grid gap-2">
                  <Field class="flex items-center justify-between gap-3" label="Heatmap">
                    <Checkbox
                      checked={heatmapEnabled()}
                      onInput={(event) => setHeatmapEnabled(event.currentTarget.checked)}
                    />
                  </Field>
                  <Field class="flex items-center justify-between gap-3" label="Histogram">
                    <Checkbox
                      checked={histogramEnabled()}
                      onInput={(event) => setHistogramEnabled(event.currentTarget.checked)}
                    />
                  </Field>
                </div>
              </div>
            </div>
          </Panel>

          <HintHost />
          <Dialog open={isDialogOpen()} onOpenChange={setIsDialogOpen}>
            <div class="grid gap-4">
              <div class="grid gap-1">
                <h2 class="font-title-secondary-base-rg text-text-primary">Order Confirmation</h2>
                <p class="font-body-primary-sm-rg text-text-secondary">
                  Review the order details before submitting it to the market.
                </p>
              </div>
              <div class="grid gap-2 rounded border border-border bg-surface-secondary p-3 font-mono-primary-sm-rg">
                <div class="flex items-center justify-between gap-4">
                  <span class="text-text-secondary">Side</span>
                  <span>Buy</span>
                </div>
                <div class="flex items-center justify-between gap-4">
                  <span class="text-text-secondary">Size</span>
                  <span>250</span>
                </div>
                <div class="flex items-center justify-between gap-4">
                  <span class="text-text-secondary">Limit</span>
                  <span>1.002500</span>
                </div>
              </div>
              <div class="flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setIsDialogOpen(false)}>
                  Cancel
                </Button>
                <Button variant="primary" onClick={() => setIsDialogOpen(false)}>
                  Submit
                </Button>
              </div>
            </div>
          </Dialog>

          <Panel title="Action receipt">
            <Changes
              entries={[
                { label: "+$5.20", positive: true },
                { label: "−2 Timber", positive: false },
              ]}
            />
          </Panel>

          <Panel title="Price history">
            <PriceTrace
              label="Timber unit price"
              points={[4.52, 4.36, 4.71, 4.43, 4.26, 4.39, 4.59, 4.72, 4.83, 4.8].map((value, cycle) => ({
                value,
                cycle,
              }))}
              describe={({ cycle, value }) => "Cycle " + cycle + " · $" + value.toFixed(2)}
            />
          </Panel>

          <Panel title="Metrics">
            <div class="grid gap-3">
              <Metric detail="Cash available" label="Balance" value="$100,000.00" />
              <Metric detail="Unrealized and realized" label="Net Worth" tone="accent" value="$104,820.25" />
              <Metric detail="Current exposure" label="Leverage" tone="warning" value="1.42x" />
              <Metric detail="No forced close" label="Liquidation" tone="success" value="None" />
            </div>
          </Panel>
        </div>

        <Panel title="Save File">
          <div class="grid gap-3">
            <div class="grid grid-cols-1 items-end gap-2 md:grid-cols-[minmax(0,1fr)_12rem_12rem_auto_auto]">
              <Field label="File name">
                <TextInput value={saveFileName()} onInput={(event) => setSaveFileName(event.currentTarget.value)} />
              </Field>
              <Field label="Storage">
                <Select
                  options={saveStorageOptions}
                  value={saveStorage()}
                  onChange={(event) => updateSaveStorage(event.currentTarget.value)}
                />
              </Field>
              <Field label="Encoding">
                <Select
                  options={saveEncodingOptions()}
                  value={saveEncoding()}
                  onChange={(event) => updateSaveEncoding(event.currentTarget.value)}
                />
              </Field>
              <Button class="h-9" variant="primary" onClick={() => void saveSampleFile()}>
                <Download aria-hidden="true" class="h-4 w-4" strokeWidth={1.8} />
                Save
              </Button>
              <Button class="h-9" onClick={() => void loadSampleFile()}>
                <Upload aria-hidden="true" class="h-4 w-4" strokeWidth={1.8} />
                Load
              </Button>
            </div>

            <Field label="Payload">
              <Textarea
                class="min-h-40 font-mono-primary-sm-rg"
                value={savePayload()}
                onInput={(event) => setSavePayload(event.currentTarget.value)}
              />
            </Field>

            <div class="grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-3">
              <Metric
                detail="Interface"
                label="Storage"
                value={<span class="block truncate">{selectedSaveStorageLabel()}</span>}
              />
              <Metric
                detail="Format"
                label="Encoding"
                value={<span class="block truncate">{selectedSaveFormatLabel()}</span>}
              />
              <Metric
                detail="File type"
                label="MIME"
                value={<span class="block truncate">{mimeTypes[saveEncoding()]}</span>}
              />
              <Metric detail="Encoded payload" label="Bytes" value={String(saveByteLength())} />
            </div>

            <Field label="Encoded output">
              <Textarea class="min-h-36 font-mono-primary-sm-rg" readOnly value={savePreview()} />
            </Field>
            <p class="break-words font-body-primary-xs-rg text-text-secondary">{saveFileStatus()}</p>
          </div>
        </Panel>

        <Panel title="Save Store Resolver">
          <div class="grid gap-3">
            <div class="grid grid-cols-1 items-end gap-2 md:grid-cols-[minmax(0,1fr)_12rem_12rem_auto_auto]">
              <Field label="File name">
                <TextInput
                  value={resolverFileName()}
                  onInput={(event) => setResolverFileName(event.currentTarget.value)}
                />
              </Field>
              <Field label="Preference">
                <Select
                  options={resolverStorageOptions}
                  value={resolverPreference() ?? "auto"}
                  onChange={(event) => updateResolverPreference(event.currentTarget.value)}
                />
              </Field>
              <Field label="Encoding">
                <Select
                  options={saveEncodingOptions()}
                  value={resolverEncoding()}
                  onChange={(event) => updateResolverEncoding(event.currentTarget.value)}
                />
              </Field>
              <Button class="h-9" variant="primary" onClick={() => void saveResolvedFile()}>
                <Download aria-hidden="true" class="h-4 w-4" strokeWidth={1.8} />
                Save
              </Button>
              <Button class="h-9" onClick={() => void loadResolvedFile()}>
                <Upload aria-hidden="true" class="h-4 w-4" strokeWidth={1.8} />
                Load
              </Button>
            </div>

            <Field label="Payload">
              <Textarea
                class="min-h-32 font-mono-primary-sm-rg"
                value={resolverPayload()}
                onInput={(event) => setResolverPayload(event.currentTarget.value)}
              />
            </Field>

            <div class="grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-3">
              <Metric detail="Requested behavior" label="Preference" value={resolverPreferenceLabel()} />
              <Metric
                detail="Selected available store"
                label="Active"
                tone={resolvedStore() ? "success" : "warning"}
                value={<span class="block truncate">{resolverActiveLabel()}</span>}
              />
              <Metric
                detail="Serializer"
                label="Encoding"
                value={<span class="block truncate">{saveSerializerLabel(resolverEncoding())}</span>}
              />
              <Metric
                detail="Usable store object"
                label="Store"
                tone={resolvedStore() ? "success" : "warning"}
                value={resolvedStore() ? "Ready" : "None"}
              />
            </div>

            <div class="grid grid-cols-[repeat(auto-fit,minmax(14rem,1fr))] gap-3">
              <For each={resolvedSaveFileStore.stores()}>
                {(entry) => (
                  <div
                    class={clsx(
                      "grid gap-2 rounded border bg-surface-secondary p-3",
                      resolvedSaveFileStore.active()?.kind === entry.kind ? "border-accent-primary" : "border-border",
                    )}
                  >
                    <div class="flex items-center justify-between gap-3">
                      <span class="font-body-primary-sm-semi text-text-primary">{saveStorageLabel(entry.kind)}</span>
                      <span class={clsx("font-body-primary-xs-semi uppercase", saveStoreStatusClasses[entry.status])}>
                        {saveStoreStatusLabels[entry.status]}
                      </span>
                    </div>
                    <p class="min-h-10 break-words font-body-primary-xs-rg text-text-secondary">{entry.message}</p>
                    <div class="grid gap-1 font-mono-primary-xs-rg text-text-secondary">
                      <div class="flex justify-between gap-3">
                        <span>store</span>
                        <span class={entry.store ? "text-success" : "text-text-secondary"}>
                          {entry.store ? "ready" : "none"}
                        </span>
                      </div>
                      {entry.kind === "opfs" ? (
                        <>
                          <div class="flex justify-between gap-3">
                            <span>usage</span>
                            <span>{formatStorageBytes(entry.usage)}</span>
                          </div>
                          <div class="flex justify-between gap-3">
                            <span>quota</span>
                            <span>{formatStorageBytes(entry.quota)}</span>
                          </div>
                        </>
                      ) : null}
                    </div>
                  </div>
                )}
              </For>
            </div>

            <p class="break-words font-body-primary-xs-rg text-text-secondary">{resolverStatusText()}</p>
          </div>
        </Panel>
      </div>
    </main>
  );
}

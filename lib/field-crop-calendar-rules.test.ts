import test from "node:test";
import assert from "node:assert/strict";
import {
  appSprayGuide,
  appStage,
  canManageCropCalendar,
  checkCrop,
  checkSprayGuide,
  checkStage,
  cleanCropImage,
  cleanLines,
  cleanSprayLink,
  resolvePestSpray,
  slugify,
  sprayKey,
  sprayProblemsOf,
  sprayUseKey,
  sprayUses,
  uniqueSlug,
  type SprayProblem,
  type SpraySection,
} from "./field-crop-calendar-rules";
import { cleanIconUri } from "./field-icon-url";

const UPLOAD = "https://skywin.qwicksapp.com/api/field/media/0f8fad5b-d9cb-469f-a165-70867728950e";
const CDN = "https://skywin.qwicksapp.com/cdn/crop-calendar/stages/rice/01-p02.jpg";
const clean = (uri: string) => cleanIconUri(uri, "production");

test("crop calendar: only admins and managers may change it", () => {
  assert.equal(canManageCropCalendar("admin"), true);
  assert.equal(canManageCropCalendar("manager"), true);
  for (const role of ["regional_manager", "sales_officer", "cashier", "", null, undefined]) assert.equal(canManageCropCalendar(role), false);
});

test("crop calendar: points are one per line, blanks dropped, spaces tidied", () => {
  assert.deepEqual(cleanLines("First  point\n\n  second\r\nthird "), ["First point", "second", "third"]);
  assert.deepEqual(cleanLines(["a", " ", "b"]), ["a", "b"]);
  assert.deepEqual(cleanLines(undefined), []);
});

test("crop calendar: addresses are made from names and never clash", () => {
  assert.equal(slugify("Black Gram"), "black-gram");
  assert.equal(slugify("  "), "item");
  assert.equal(slugify("நெல்"), "item");
  assert.equal(uniqueSlug("rice", ["rice", "rice-2"]), "rice-3");
  assert.equal(uniqueSlug("maize", ["rice"]), "maize");
});

test("crop calendar: photos are dashboard uploads or the original CDN photos", () => {
  assert.equal(cleanCropImage(UPLOAD, clean), UPLOAD);
  assert.equal(cleanCropImage(CDN, clean), CDN);
  assert.equal(cleanCropImage("", clean), null);
  assert.throws(() => cleanCropImage("https://example.com/a.jpg", clean));
  assert.throws(() => cleanCropImage("https://skywin.qwicksapp.com/cdn/crop-calendar/../secret.jpg", clean));
});

test("crop calendar: a crop needs an English name", () => {
  assert.deepEqual(checkCrop({ nameEn: " ", nameTa: "", image: null, active: true }, clean).errors, ["Enter the crop name in English."]);
  const ok = checkCrop({ nameEn: " Rice ", nameTa: "நெல்", image: CDN, active: false }, clean);
  assert.deepEqual(ok, { value: { nameEn: "Rice", nameTa: "நெல்", image: CDN, active: false }, errors: [] });
});

test("crop calendar: a stage keeps its pests in order and checks each one", () => {
  const input = {
    nameEn: "Nursery",
    nameTa: "நாற்றங்கால்",
    windowEn: "",
    windowTa: "",
    bodyEn: "Line one\nLine two",
    bodyTa: ["ஒன்று"],
    image: CDN,
    pestsTitleEn: "Major Pests",
    pestsTitleTa: "",
    active: true,
    pests: [
      { en: "Thrips", ta: "", bodyEn: "Sucks sap", bodyTa: "", image: UPLOAD, active: true },
      { en: "Blast", ta: "", bodyEn: [], bodyTa: [], image: null, active: false },
    ],
  };
  const { value, errors } = checkStage(input, clean);
  assert.deepEqual(errors, []);
  assert.deepEqual(value.bodyEn, ["Line one", "Line two"]);
  assert.deepEqual(value.pests.map((p) => [p.en, p.active, p.bodyEn]), [["Thrips", true, ["Sucks sap"]], ["Blast", false, []]]);
  const bad = checkStage({ ...input, pests: [{ en: "", image: "https://example.com/x.jpg" }] }, clean);
  assert.equal(bad.errors.length, 2);
});

test("crop calendar: the app gets shown pests only, in the app's field names", () => {
  const stage = appStage({
    key: "01-nursery",
    nameEn: "Nursery",
    nameTa: "",
    windowEn: "",
    windowTa: "",
    bodyEn: ["a"],
    bodyTa: [],
    imageUrl: null,
    pestsTitleEn: "",
    pestsTitleTa: "",
    pests: [
      { en: "Shown", ta: "", bodyEn: [], bodyTa: [], image: null, active: true },
      { en: "Hidden", ta: "", bodyEn: [], bodyTa: [], image: null, active: false },
    ],
  });
  assert.equal(stage.id, "01-nursery");
  assert.deepEqual(stage.pests.map((p) => p.en), ["Shown"]);
  assert.equal("active" in stage.pests[0]!, false);
});

test("crop calendar: Spray guide rows are checked and sent like recommendations.json", () => {
  const raw = [
    {
      id: "weeds",
      title: "Weeds",
      problems: [
        {
          name: "Post-emergence",
          symptoms: "",
          stage: "",
          chemicals: [
            { name: "", dose: "", brands: [{ company: "Other", name: "RiceAct" }] },
            { name: "Bispyribac", dose: "100 ml", note: "Spray at 20 DAT", brands: [{ company: "PI", name: "Nominee", productIds: [5, "5", -1] }] },
          ],
        },
      ],
    },
  ];
  const { value, errors } = checkSprayGuide(raw);
  assert.deepEqual(errors, []);
  assert.deepEqual(value[0]!.problems[0]!.chemicals[1]!.brands[0]!.productIds, [5]);
  const app = appSprayGuide("Rice", value)!;
  assert.deepEqual(app.sections[0]!.problems[0]!.chemicals[0], { name: "", dose: "", brands: [{ company: "Other", name: "RiceAct" }] });
  assert.equal(app.sections[0]!.problems[0]!.chemicals[1]!.note, "Spray at 20 DAT");
  assert.equal(appSprayGuide("Rice", []), null);

  const bad = checkSprayGuide([{ title: "", problems: [{ name: "", chemicals: [{ name: "", brands: [] }] }] }]);
  assert.equal(bad.errors.length, 3);
});

// ---- Pests ↔ Spray guide (Rice and Cotton names as on live, 4 Dec 2026) ----

const problem = (name: string, chemicals = 1): SprayProblem => ({
  name,
  symptoms: "",
  stage: "",
  chemicals: Array.from({ length: chemicals }, (_, i) => ({ name: `Chem ${i + 1}`, dose: "", note: "", brands: [] })),
});
const section = (id: string, title: string, names: string[]): SpraySection => ({ id, title, problems: names.map((n) => problem(n)) });

const RICE: SpraySection[] = [
  section("insects", "Insects", ["Thrips", "Stem Borer", "Leaf Folder", "Brown Plant Hopper (BPH)", "Gall Midge", "Ear Head Bug", "Green Leaf Hopper"]),
  section("diseases", "Diseases", ["Blast", "Brown Spot", "Sheath Blight", "Bacterial Leaf Blight", "Sheath Rot"]),
  section("weeds", "Weeds", ["Pre-emergence", "Post-emergence"]),
];
const COTTON: SpraySection[] = [
  section("insects", "Insects", [
    "Leaf Hopper",
    "Aphids",
    "Thrips",
    "Whitefly",
    "Mealybug",
    "Mites",
    "Pink Bollworm",
    "American Bollworm",
    "Spotted Bollworm",
    "Cotton Stem Weevil",
  ]),
  section("diseases", "Diseases", ["Root Rot", "Fusarium Wilt", "Powdery Mildew", "Anthracnose", "Bacterial Blight", "Leaf Curl Virus"]),
  section("weeds", "Weeds", ["Pre-emergence", "Pre-emergence & early post-emergence"]),
];
const auto = (en: string, sections: SpraySection[]) => {
  const { ref } = resolvePestSpray({ en }, sections);
  return ref ? `${ref.section.title} › ${ref.problem ? ref.problem.name : "all"}` : null;
};

test("crop calendar: names are matched ignoring case, spaces, brackets and a final s", () => {
  assert.equal(sprayKey("Brown Plant Hopper (BPH)"), "brownplanthopper");
  assert.equal(sprayKey("White fly"), sprayKey("Whitefly"));
  assert.equal(sprayKey("Green Leaf Hoppers"), sprayKey("Green Leaf Hopper"));
  assert.equal(sprayKey("Pink bollworm"), sprayKey("Pink Bollworm"));
  assert.equal(sprayKey("இலைப்பேன்"), "");
});

test("crop calendar: every Rice pest finds its Spray guide entry by name", () => {
  const expected: Record<string, string | null> = {
    Thrips: "Insects › Thrips",
    Weeds: "Weeds › all",
    Blast: "Diseases › Blast",
    "Gall Midge": "Insects › Gall Midge",
    "Stem Borer": "Insects › Stem Borer",
    "Bacterial Leaf Blight": "Diseases › Bacterial Leaf Blight",
    "Sheath Blight": "Diseases › Sheath Blight",
    "Rice Case Worm": null,
    "Leaf Folder": "Insects › Leaf Folder",
    "Brown Plant Hopper": "Insects › Brown Plant Hopper (BPH)",
    "Stem Rot": null,
    "Green Leaf Hoppers": "Insects › Green Leaf Hopper",
    "Cut Worm": null,
    "Gundhy Bug": "Insects › Ear Head Bug",
  };
  for (const [pest, want] of Object.entries(expected)) assert.equal(auto(pest, RICE), want, pest);
});

test("crop calendar: every Cotton pest finds its Spray guide entry by name", () => {
  const expected: Record<string, string | null> = {
    Weeds: "Weeds › all",
    Aphids: "Insects › Aphids",
    Thrips: "Insects › Thrips",
    Jassids: "Insects › Leaf Hopper",
    Bollworm: "Insects › American Bollworm",
    "Spotted Bollworm": "Insects › Spotted Bollworm",
    "Spotted bollworm": "Insects › Spotted Bollworm",
    "Leaf Spot": null,
    "Pink Bollworm": "Insects › Pink Bollworm",
    "Pink bollworm": "Insects › Pink Bollworm",
    "White fly": "Insects › Whitefly",
    "Nymphs and adults are sluggish creatures": null,
  };
  for (const [pest, want] of Object.entries(expected)) assert.equal(auto(pest, COTTON), want, pest);
  assert.equal(auto("Thrips", []), null);
  assert.equal(auto("Thrips", null as unknown as SpraySection[]), null);
});

test("crop calendar: a pest's Spray guide entry can be chosen or turned off on the dashboard", () => {
  assert.deepEqual(resolvePestSpray({ en: "Thrips", spray: { mode: "none" } }, RICE), { ref: null, auto: false, broken: false });
  const picked = resolvePestSpray({ en: "Leaf Spot", spray: { mode: "pick", section: "diseases", problem: "anthracnose" } }, COTTON);
  assert.equal(picked.ref?.problem?.name, "Anthracnose");
  assert.equal(picked.auto, false);
  const whole = resolvePestSpray({ en: "Grass", spray: { mode: "pick", section: "weeds", problem: null } }, RICE);
  assert.equal(sprayProblemsOf(whole.ref).length, 2);
  assert.equal(resolvePestSpray({ en: "Thrips", spray: { mode: "pick", section: "insects", problem: "Gone" } }, RICE).broken, true);
  assert.equal(resolvePestSpray({ en: "Thrips", spray: { mode: "pick", section: "gone", problem: null } }, RICE).broken, true);
});

test("crop calendar: links are tidied when a stage is saved; automatic ones aren't stored", () => {
  assert.deepEqual(cleanSprayLink(undefined), { mode: "auto" });
  assert.deepEqual(cleanSprayLink({ mode: "pick", section: "", problem: "x" }), { mode: "auto" });
  assert.deepEqual(cleanSprayLink({ mode: "pick", section: " weeds ", problem: null }), { mode: "pick", section: "weeds", problem: null });
  assert.deepEqual(cleanSprayLink({ mode: "pick", section: "insects", problem: "  Stem  Borer " }), { mode: "pick", section: "insects", problem: "Stem Borer" });
  assert.deepEqual(cleanSprayLink({ mode: "drop table" }), { mode: "auto" });
  const { value } = checkStage(
    {
      nameEn: "Nursery",
      nameTa: "",
      windowEn: "",
      windowTa: "",
      bodyEn: [],
      bodyTa: [],
      image: null,
      pestsTitleEn: "",
      pestsTitleTa: "",
      active: true,
      pests: [
        { en: "Thrips", spray: { mode: "auto" } },
        { en: "Blast", spray: { mode: "none" } },
      ],
    },
    clean
  );
  assert.equal("spray" in value.pests[0]!, false);
  assert.deepEqual(value.pests[1]!.spray, { mode: "none" });
});

test("crop calendar: the app gets each pest's chemicals; entries without chemicals are left out", () => {
  const sections = [section("insects", "Insects", ["Thrips"]), { id: "x", title: "X", problems: [problem("Empty", 0)] }];
  const stage = appStage(
    {
      key: "01",
      nameEn: "Nursery",
      nameTa: "",
      windowEn: "",
      windowTa: "",
      bodyEn: [],
      bodyTa: [],
      imageUrl: null,
      pestsTitleEn: "",
      pestsTitleTa: "",
      pests: [
        { en: "Thrips", ta: "", bodyEn: [], bodyTa: [], image: null, active: true },
        { en: "Empty", ta: "", bodyEn: [], bodyTa: [], image: null, active: true },
        { en: "Thrips", ta: "", bodyEn: [], bodyTa: [], image: null, active: true, spray: { mode: "none" } },
      ],
    },
    sections
  );
  assert.deepEqual(stage.pests[0]!.spray, [{ name: "Thrips", symptoms: "", stage: "", chemicals: [{ name: "Chem 1", dose: "", brands: [] }] }]);
  assert.equal("spray" in stage.pests[1]!, false);
  assert.equal("spray" in stage.pests[2]!, false);
});

test("crop calendar: the dashboard sees which entries the app shows, and under which pests", () => {
  const uses = sprayUses(
    [
      { nameEn: "Nursery", active: true, pests: [{ en: "Thrips", ta: "", bodyEn: [], bodyTa: [], image: null, active: true }] },
      { nameEn: "Tillering", active: true, pests: [{ en: "Thrips", ta: "", bodyEn: [], bodyTa: [], image: null, active: false }] },
      { nameEn: "Hidden", active: false, pests: [{ en: "Blast", ta: "", bodyEn: [], bodyTa: [], image: null, active: true }] },
      { nameEn: "Transplanting", active: true, pests: [{ en: "Weeds", ta: "", bodyEn: [], bodyTa: [], image: null, active: true }] },
    ],
    RICE
  );
  assert.deepEqual(uses[sprayUseKey("insects", "Thrips")], ["Nursery › Thrips"]);
  assert.deepEqual(uses[sprayUseKey("weeds", "Post-emergence")], ["Transplanting › Weeds"]);
  assert.equal(uses[sprayUseKey("diseases", "Blast")], undefined);
  assert.equal(uses[sprayUseKey("diseases", "Brown Spot")], undefined);
});

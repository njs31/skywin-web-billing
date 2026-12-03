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
  slugify,
  uniqueSlug,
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

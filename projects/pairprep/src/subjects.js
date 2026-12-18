import { topicGroups } from "./syllabus.js";
export const subjects = {
  maths: {
    name: "Mathematics (Standard)",
    short: "Maths Standard",
    icon: "triangular-ruler",
    tint: "#fbdfae",
  },
  english: {
    name: "English",
    short: "English",
    icon: "open-book",
    tint: "#f6d4ce",
  },
  sst: {
    name: "Social Science (SST)",
    short: "Social Science",
    icon: "globe-showing-asia-australia",
    tint: "#d0e7e3",
  },
  science: {
    name: "Science",
    short: "Science",
    icon: "microscope",
    tint: "#cfe3f5",
  },
  ai: {
    name: "Artificial Intelligence (AI)",
    short: "Artificial Intelligence",
    icon: "robot",
    tint: "#e4d8f6",
  },
};
export const art = (id) => "/stickers/" + id + ".webp";
export const topics = Object.fromEntries(
  Object.entries(topicGroups).map(([id, groups]) => [
    id,
    Object.values(groups).flat(),
  ]),
);

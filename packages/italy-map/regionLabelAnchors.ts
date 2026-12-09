import { REGION_LABEL_COORDINATES, REGION_LABEL_NAMES, REGION_LABEL_ROTATION, REGION_LABEL_TEXT_SCALE } from "./regionLabelConstants";

export interface RegionLabelAnchor {
  id: string;
  name: string;
  coordinates: [longitude: number, latitude: number];
  rotation: number;
  textScale: number;
}

export const REGION_LABEL_ANCHORS: readonly RegionLabelAnchor[] = [
  { id: "01", name: REGION_LABEL_NAMES["01"], coordinates: REGION_LABEL_COORDINATES["01"], rotation: REGION_LABEL_ROTATION["01"], textScale: REGION_LABEL_TEXT_SCALE["01"] },
  { id: "02", name: REGION_LABEL_NAMES["02"], coordinates: REGION_LABEL_COORDINATES["02"], rotation: REGION_LABEL_ROTATION["02"], textScale: REGION_LABEL_TEXT_SCALE["02"] },
  { id: "07", name: REGION_LABEL_NAMES["07"], coordinates: REGION_LABEL_COORDINATES["07"], rotation: REGION_LABEL_ROTATION["07"], textScale: REGION_LABEL_TEXT_SCALE["07"] },
  { id: "03", name: REGION_LABEL_NAMES["03"], coordinates: REGION_LABEL_COORDINATES["03"], rotation: REGION_LABEL_ROTATION["03"], textScale: REGION_LABEL_TEXT_SCALE["03"] },
  { id: "04", name: REGION_LABEL_NAMES["04"], coordinates: REGION_LABEL_COORDINATES["04"], rotation: REGION_LABEL_ROTATION["04"], textScale: REGION_LABEL_TEXT_SCALE["04"] },
  { id: "05", name: REGION_LABEL_NAMES["05"], coordinates: REGION_LABEL_COORDINATES["05"], rotation: REGION_LABEL_ROTATION["05"], textScale: REGION_LABEL_TEXT_SCALE["05"] },
  { id: "06", name: REGION_LABEL_NAMES["06"], coordinates: REGION_LABEL_COORDINATES["06"], rotation: REGION_LABEL_ROTATION["06"], textScale: REGION_LABEL_TEXT_SCALE["06"] },
  { id: "08", name: REGION_LABEL_NAMES["08"], coordinates: REGION_LABEL_COORDINATES["08"], rotation: REGION_LABEL_ROTATION["08"], textScale: REGION_LABEL_TEXT_SCALE["08"] },
  { id: "11", name: REGION_LABEL_NAMES["11"], coordinates: REGION_LABEL_COORDINATES["11"], rotation: REGION_LABEL_ROTATION["11"], textScale: REGION_LABEL_TEXT_SCALE["11"] },
  { id: "09", name: REGION_LABEL_NAMES["09"], coordinates: REGION_LABEL_COORDINATES["09"], rotation: REGION_LABEL_ROTATION["09"], textScale: REGION_LABEL_TEXT_SCALE["09"] },
  { id: "10", name: REGION_LABEL_NAMES["10"], coordinates: REGION_LABEL_COORDINATES["10"], rotation: REGION_LABEL_ROTATION["10"], textScale: REGION_LABEL_TEXT_SCALE["10"] },
  { id: "12", name: REGION_LABEL_NAMES["12"], coordinates: REGION_LABEL_COORDINATES["12"], rotation: REGION_LABEL_ROTATION["12"], textScale: REGION_LABEL_TEXT_SCALE["12"] },
  { id: "15", name: REGION_LABEL_NAMES["15"], coordinates: REGION_LABEL_COORDINATES["15"], rotation: REGION_LABEL_ROTATION["15"], textScale: REGION_LABEL_TEXT_SCALE["15"] },
  { id: "13", name: REGION_LABEL_NAMES["13"], coordinates: REGION_LABEL_COORDINATES["13"], rotation: REGION_LABEL_ROTATION["13"], textScale: REGION_LABEL_TEXT_SCALE["13"] },
  { id: "14", name: REGION_LABEL_NAMES["14"], coordinates: REGION_LABEL_COORDINATES["14"], rotation: REGION_LABEL_ROTATION["14"], textScale: REGION_LABEL_TEXT_SCALE["14"] },
  { id: "16", name: REGION_LABEL_NAMES["16"], coordinates: REGION_LABEL_COORDINATES["16"], rotation: REGION_LABEL_ROTATION["16"], textScale: REGION_LABEL_TEXT_SCALE["16"] },
  { id: "17", name: REGION_LABEL_NAMES["17"], coordinates: REGION_LABEL_COORDINATES["17"], rotation: REGION_LABEL_ROTATION["17"], textScale: REGION_LABEL_TEXT_SCALE["17"] },
  { id: "18", name: REGION_LABEL_NAMES["18"], coordinates: REGION_LABEL_COORDINATES["18"], rotation: REGION_LABEL_ROTATION["18"], textScale: REGION_LABEL_TEXT_SCALE["18"] },
  { id: "19", name: REGION_LABEL_NAMES["19"], coordinates: REGION_LABEL_COORDINATES["19"], rotation: REGION_LABEL_ROTATION["19"], textScale: REGION_LABEL_TEXT_SCALE["19"] },
  { id: "20", name: REGION_LABEL_NAMES["20"], coordinates: REGION_LABEL_COORDINATES["20"], rotation: REGION_LABEL_ROTATION["20"], textScale: REGION_LABEL_TEXT_SCALE["20"] },
];

import type { ItalyMapStyles } from "../types";

export type ItalyMapThemeId = "nero" | "bianco" | "celeste" | "carta" | "notturno";

export type ItalyMapTheme = {
  id: ItalyMapThemeId;
  label: string;
  styles: ItalyMapStyles;
};

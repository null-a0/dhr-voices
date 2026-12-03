import { LANGS } from "@/config/app";
import type { LangCode } from "@/types";

export const langName = (lang: LangCode | string) => LANGS[lang as LangCode]?.label ?? lang;

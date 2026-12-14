import esMessages from "./es.json";

export type SupportedLocale = "es";

export const DEFAULT_LOCALE: SupportedLocale = "es";

export type MessagesDictionary = typeof esMessages;

type NestedKeyOf<TNode> = TNode extends string
  ? never
  : {
      [TKey in Extract<keyof TNode, string>]: TNode[TKey] extends string
        ? TKey
        : `${TKey}.${NestedKeyOf<TNode[TKey]>}`;
    }[Extract<keyof TNode, string>];

export type MessageKey = NestedKeyOf<MessagesDictionary>;

export type InterpolationParams = Readonly<Record<string, string | number>>;

const DICTIONARIES: Readonly<Record<SupportedLocale, MessagesDictionary>> = {
  es: esMessages,
};

const PLACEHOLDER_PATTERN = /\{\{(\w+)\}\}/g;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function resolveRawMessage(
  dictionary: MessagesDictionary,
  key: MessageKey,
): string {
  const segments = key.split(".");
  let current: unknown = dictionary;

  for (const segment of segments) {
    if (!isRecord(current) || !(segment in current)) {
      return key;
    }
    current = current[segment];
  }

  return typeof current === "string" ? current : key;
}

function interpolate(template: string, params?: InterpolationParams): string {
  if (!params) {
    return template;
  }

  return template.replaceAll(
    PLACEHOLDER_PATTERN,
    (match: string, tokenName: string) => {
      const value = params[tokenName];
      return value === undefined ? match : String(value);
    },
  );
}

export function isSupportedLocale(value: string): value is SupportedLocale {
  return value in DICTIONARIES;
}

export function getDictionary(
  locale: SupportedLocale = DEFAULT_LOCALE,
): MessagesDictionary {
  return DICTIONARIES[locale];
}

export function t(
  key: MessageKey,
  params?: InterpolationParams,
  locale: SupportedLocale = DEFAULT_LOCALE,
): string {
  const rawMessage = resolveRawMessage(getDictionary(locale), key);
  return interpolate(rawMessage, params);
}

export function createTranslator(
  locale: SupportedLocale = DEFAULT_LOCALE,
): (key: MessageKey, params?: InterpolationParams) => string {
  return (key: MessageKey, params?: InterpolationParams) =>
    t(key, params, locale);
}

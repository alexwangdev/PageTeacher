/* eslint-disable import/no-duplicates -- the resolver maps `x` to `x.web`; these are distinct files to tsc */
// Type-only conformance checks; never imported at runtime.
// Metro resolves `x` to `x.web.ts` / `x.native.ts`, bypassing the shared `x.ts` declaration,
// so every platform file must export everything the shared contract declares.
import type * as AiContract from './ai/router';
import type * as AiNative from './ai/router.native';
import type * as AiWeb from './ai/router.web';
import type * as FbContract from './firebase/index';
import type * as FbNative from './firebase/index.native';
import type * as FbWeb from './firebase/index.web';

import type * as DataContract from './data/index';
import type * as DataNative from './data/index.native';
import type * as DataWeb from './data/index.web';
import type * as OcrContract from './features/ocr/index';
import type * as OcrNative from './features/ocr/index.native';
import type * as OcrWeb from './features/ocr/index.web';

import type * as ExpContract from './features/export/index';
import type * as ExpNative from './features/export/index.native';
import type * as ExpWeb from './features/export/index.web';


import type * as OnContract from './lib/online';
import type * as OnNative from './lib/online.native';
import type * as OnWeb from './lib/online.web';

import type * as WmContract from './lib/wikimedia';
import type * as WmNative from './lib/wikimedia.native';
import type * as WmWeb from './lib/wikimedia.web';

type Conforms<Impl extends Contract, Contract> = Impl;

export type _AiWeb = Conforms<typeof AiWeb, typeof AiContract>;
export type _AiNative = Conforms<typeof AiNative, typeof AiContract>;
export type _FbWeb = Conforms<typeof FbWeb, typeof FbContract>;
export type _FbNative = Conforms<typeof FbNative, typeof FbContract>;
export type _DataWeb = Conforms<typeof DataWeb, typeof DataContract>;
export type _DataNative = Conforms<typeof DataNative, typeof DataContract>;
export type _OcrWeb = Conforms<typeof OcrWeb, typeof OcrContract>;
export type _OcrNative = Conforms<typeof OcrNative, typeof OcrContract>;
export type _ExpWeb = Conforms<typeof ExpWeb, typeof ExpContract>;
export type _ExpNative = Conforms<typeof ExpNative, typeof ExpContract>;
export type _OnWeb = Conforms<typeof OnWeb, typeof OnContract>;
export type _OnNative = Conforms<typeof OnNative, typeof OnContract>;
export type _WmWeb = Conforms<typeof WmWeb, typeof WmContract>;
export type _WmNative = Conforms<typeof WmNative, typeof WmContract>;

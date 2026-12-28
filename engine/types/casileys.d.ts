/**
 * Casileys 0.5.2 ships the builders and `parseInteractiveReply` in JavaScript
 * without declaration files. This augmentation describes only the surface the
 * engine touches; the library's own d.ts still types everything else.
 */
import '@kaels/casileys';

declare module '@kaels/casileys' {
  export interface ParsedInteractiveReply {
    kind: 'buttons_response' | 'list_response' | 'native_flow_response' | 'template_button_reply' | null;
    id: string | null;
    displayText: string | null;
    params: Record<string, any> | null;
  }

  export function parseInteractiveReply(message: unknown): ParsedInteractiveReply;

  export class Button {
    constructor(client: any);
    [key: string]: any;
  }
  export class ButtonV2 {
    constructor(client: any);
    [key: string]: any;
  }
  export class ButtonV3 {
    constructor(client: any);
    [key: string]: any;
  }
  export class Carousel {
    constructor(client: any);
    [key: string]: any;
  }
  export class Poll {
    constructor(client: any);
    [key: string]: any;
  }
  export class NativeFlow {
    constructor(client: any);
    [key: string]: any;
  }
  export class Album {
    constructor(client: any);
    [key: string]: any;
  }
  export class Contact {
    constructor(client: any);
    [key: string]: any;
  }
  export class Location {
    constructor(client: any);
    [key: string]: any;
  }
  export class AIRich {
    constructor(client: any, options?: { dynamic?: boolean; unsupportedTypeAlert?: boolean });
    [key: string]: any;
  }
  export class Toolkit {
    static stringifyEscaped(value: unknown): string;
  }
  export class A2UI {
    constructor(client: any);
    [key: string]: any;
  }
  export function sendA2UIWidget(client: any, jid: string, tree: unknown, options?: Record<string, any>): Promise<any>;
}

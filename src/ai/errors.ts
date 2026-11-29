/** ONLY_ON_DEVICE requested but no on-device model. No cloud request was sent. */
export class OnDeviceUnavailable extends Error {
  constructor(detail?: string) {
    super(detail ? `On-device model unavailable: ${detail}` : 'On-device model unavailable');
    this.name = 'OnDeviceUnavailable';
  }
}

/** On-device input exceeds the §2 limit; caller must split the page and send one segment. */
export class OnDeviceInputTooLong extends Error {
  constructor(public readonly estimatedTokens: number, public readonly limit: number) {
    super(`On-device input too long (~${estimatedTokens} tokens > ${limit}). Send one segment at a time.`);
    this.name = 'OnDeviceInputTooLong';
  }
}

/** Model returned output that could not be parsed after one retry. Raw text is never rendered. */
export class AiParseError extends Error {
  constructor() {
    super('The model returned an unreadable answer. Please try again.');
    this.name = 'AiParseError';
  }
}

export class AiRequestInvalid extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AiRequestInvalid';
  }
}

/** A cloud step was requested while the device is offline. No request was sent. */
export class OfflineNeedsCloud extends Error {
  constructor() {
    super("You're offline, and this step needs the cloud. On-device features and saved lessons still work.");
    this.name = 'OfflineNeedsCloud';
  }
}

/** This device has made too many AI requests; nothing was sent. */
export class RateLimited extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RateLimited';
  }
}

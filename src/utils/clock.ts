export interface Clock {
  now(): Date;
}

export class SystemClock implements Clock {
  now() {
    return new Date();
  }
}

export class FakeClock implements Clock {
  private t: Date;
  constructor(start = new Date("2025-01-01T00:00:00Z")) {
    this.t = start;
  }
  now() {
    return new Date(this.t);
  }
  advanceMs(ms: number) {
    this.t = new Date(this.t.getTime() + ms);
  }
}

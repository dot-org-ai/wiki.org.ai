var __defProp = Object.defineProperty;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __publicField = (obj, key, value) => {
  __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);
  return value;
};

// ../../node_modules/.pnpm/unenv@2.0.0-rc.14/node_modules/unenv/dist/runtime/_internal/utils.mjs
function createNotImplementedError(name) {
  return new Error(`[unenv] ${name} is not implemented yet!`);
}
__name(createNotImplementedError, "createNotImplementedError");
function notImplemented(name) {
  const fn = /* @__PURE__ */ __name(() => {
    throw createNotImplementedError(name);
  }, "fn");
  return Object.assign(fn, { __unenv__: true });
}
__name(notImplemented, "notImplemented");
function notImplementedClass(name) {
  return class {
    __unenv__ = true;
    constructor() {
      throw new Error(`[unenv] ${name} is not implemented yet!`);
    }
  };
}
__name(notImplementedClass, "notImplementedClass");

// ../../node_modules/.pnpm/unenv@2.0.0-rc.14/node_modules/unenv/dist/runtime/node/internal/perf_hooks/performance.mjs
var _timeOrigin = globalThis.performance?.timeOrigin ?? Date.now();
var _performanceNow = globalThis.performance?.now ? globalThis.performance.now.bind(globalThis.performance) : () => Date.now() - _timeOrigin;
var nodeTiming = {
  name: "node",
  entryType: "node",
  startTime: 0,
  duration: 0,
  nodeStart: 0,
  v8Start: 0,
  bootstrapComplete: 0,
  environment: 0,
  loopStart: 0,
  loopExit: 0,
  idleTime: 0,
  uvMetricsInfo: {
    loopCount: 0,
    events: 0,
    eventsWaiting: 0
  },
  detail: void 0,
  toJSON() {
    return this;
  }
};
var PerformanceEntry = class {
  __unenv__ = true;
  detail;
  entryType = "event";
  name;
  startTime;
  constructor(name, options) {
    this.name = name;
    this.startTime = options?.startTime || _performanceNow();
    this.detail = options?.detail;
  }
  get duration() {
    return _performanceNow() - this.startTime;
  }
  toJSON() {
    return {
      name: this.name,
      entryType: this.entryType,
      startTime: this.startTime,
      duration: this.duration,
      detail: this.detail
    };
  }
};
__name(PerformanceEntry, "PerformanceEntry");
var PerformanceMark = /* @__PURE__ */ __name(class PerformanceMark2 extends PerformanceEntry {
  entryType = "mark";
  constructor() {
    super(...arguments);
  }
  get duration() {
    return 0;
  }
}, "PerformanceMark");
var PerformanceMeasure = class extends PerformanceEntry {
  entryType = "measure";
};
__name(PerformanceMeasure, "PerformanceMeasure");
var PerformanceResourceTiming = class extends PerformanceEntry {
  entryType = "resource";
  serverTiming = [];
  connectEnd = 0;
  connectStart = 0;
  decodedBodySize = 0;
  domainLookupEnd = 0;
  domainLookupStart = 0;
  encodedBodySize = 0;
  fetchStart = 0;
  initiatorType = "";
  name = "";
  nextHopProtocol = "";
  redirectEnd = 0;
  redirectStart = 0;
  requestStart = 0;
  responseEnd = 0;
  responseStart = 0;
  secureConnectionStart = 0;
  startTime = 0;
  transferSize = 0;
  workerStart = 0;
  responseStatus = 0;
};
__name(PerformanceResourceTiming, "PerformanceResourceTiming");
var PerformanceObserverEntryList = class {
  __unenv__ = true;
  getEntries() {
    return [];
  }
  getEntriesByName(_name, _type) {
    return [];
  }
  getEntriesByType(type) {
    return [];
  }
};
__name(PerformanceObserverEntryList, "PerformanceObserverEntryList");
var Performance = class {
  __unenv__ = true;
  timeOrigin = _timeOrigin;
  eventCounts = /* @__PURE__ */ new Map();
  _entries = [];
  _resourceTimingBufferSize = 0;
  navigation = void 0;
  timing = void 0;
  timerify(_fn, _options) {
    throw createNotImplementedError("Performance.timerify");
  }
  get nodeTiming() {
    return nodeTiming;
  }
  eventLoopUtilization() {
    return {};
  }
  markResourceTiming() {
    return new PerformanceResourceTiming("");
  }
  onresourcetimingbufferfull = null;
  now() {
    if (this.timeOrigin === _timeOrigin) {
      return _performanceNow();
    }
    return Date.now() - this.timeOrigin;
  }
  clearMarks(markName) {
    this._entries = markName ? this._entries.filter((e) => e.name !== markName) : this._entries.filter((e) => e.entryType !== "mark");
  }
  clearMeasures(measureName) {
    this._entries = measureName ? this._entries.filter((e) => e.name !== measureName) : this._entries.filter((e) => e.entryType !== "measure");
  }
  clearResourceTimings() {
    this._entries = this._entries.filter((e) => e.entryType !== "resource" || e.entryType !== "navigation");
  }
  getEntries() {
    return this._entries;
  }
  getEntriesByName(name, type) {
    return this._entries.filter((e) => e.name === name && (!type || e.entryType === type));
  }
  getEntriesByType(type) {
    return this._entries.filter((e) => e.entryType === type);
  }
  mark(name, options) {
    const entry = new PerformanceMark(name, options);
    this._entries.push(entry);
    return entry;
  }
  measure(measureName, startOrMeasureOptions, endMark) {
    let start;
    let end;
    if (typeof startOrMeasureOptions === "string") {
      start = this.getEntriesByName(startOrMeasureOptions, "mark")[0]?.startTime;
      end = this.getEntriesByName(endMark, "mark")[0]?.startTime;
    } else {
      start = Number.parseFloat(startOrMeasureOptions?.start) || this.now();
      end = Number.parseFloat(startOrMeasureOptions?.end) || this.now();
    }
    const entry = new PerformanceMeasure(measureName, {
      startTime: start,
      detail: {
        start,
        end
      }
    });
    this._entries.push(entry);
    return entry;
  }
  setResourceTimingBufferSize(maxSize) {
    this._resourceTimingBufferSize = maxSize;
  }
  addEventListener(type, listener, options) {
    throw createNotImplementedError("Performance.addEventListener");
  }
  removeEventListener(type, listener, options) {
    throw createNotImplementedError("Performance.removeEventListener");
  }
  dispatchEvent(event) {
    throw createNotImplementedError("Performance.dispatchEvent");
  }
  toJSON() {
    return this;
  }
};
__name(Performance, "Performance");
var PerformanceObserver = class {
  __unenv__ = true;
  _callback = null;
  constructor(callback) {
    this._callback = callback;
  }
  takeRecords() {
    return [];
  }
  disconnect() {
    throw createNotImplementedError("PerformanceObserver.disconnect");
  }
  observe(options) {
    throw createNotImplementedError("PerformanceObserver.observe");
  }
  bind(fn) {
    return fn;
  }
  runInAsyncScope(fn, thisArg, ...args) {
    return fn.call(thisArg, ...args);
  }
  asyncId() {
    return 0;
  }
  triggerAsyncId() {
    return 0;
  }
  emitDestroy() {
    return this;
  }
};
__name(PerformanceObserver, "PerformanceObserver");
__publicField(PerformanceObserver, "supportedEntryTypes", []);
var performance = globalThis.performance && "addEventListener" in globalThis.performance ? globalThis.performance : new Performance();

// ../../node_modules/.pnpm/@cloudflare+unenv-preset@2.0.2_unenv@2.0.0-rc.14_workerd@1.20250718.0/node_modules/@cloudflare/unenv-preset/dist/runtime/polyfill/performance.mjs
globalThis.performance = performance;
globalThis.Performance = Performance;
globalThis.PerformanceEntry = PerformanceEntry;
globalThis.PerformanceMark = PerformanceMark;
globalThis.PerformanceMeasure = PerformanceMeasure;
globalThis.PerformanceObserver = PerformanceObserver;
globalThis.PerformanceObserverEntryList = PerformanceObserverEntryList;
globalThis.PerformanceResourceTiming = PerformanceResourceTiming;

// ../../node_modules/.pnpm/unenv@2.0.0-rc.14/node_modules/unenv/dist/runtime/node/console.mjs
import { Writable } from "node:stream";

// ../../node_modules/.pnpm/unenv@2.0.0-rc.14/node_modules/unenv/dist/runtime/mock/noop.mjs
var noop_default = Object.assign(() => {
}, { __unenv__: true });

// ../../node_modules/.pnpm/unenv@2.0.0-rc.14/node_modules/unenv/dist/runtime/node/console.mjs
var _console = globalThis.console;
var _ignoreErrors = true;
var _stderr = new Writable();
var _stdout = new Writable();
var log = _console?.log ?? noop_default;
var info = _console?.info ?? log;
var trace = _console?.trace ?? info;
var debug = _console?.debug ?? log;
var table = _console?.table ?? log;
var error = _console?.error ?? log;
var warn = _console?.warn ?? error;
var createTask = _console?.createTask ?? /* @__PURE__ */ notImplemented("console.createTask");
var clear = _console?.clear ?? noop_default;
var count = _console?.count ?? noop_default;
var countReset = _console?.countReset ?? noop_default;
var dir = _console?.dir ?? noop_default;
var dirxml = _console?.dirxml ?? noop_default;
var group = _console?.group ?? noop_default;
var groupEnd = _console?.groupEnd ?? noop_default;
var groupCollapsed = _console?.groupCollapsed ?? noop_default;
var profile = _console?.profile ?? noop_default;
var profileEnd = _console?.profileEnd ?? noop_default;
var time = _console?.time ?? noop_default;
var timeEnd = _console?.timeEnd ?? noop_default;
var timeLog = _console?.timeLog ?? noop_default;
var timeStamp = _console?.timeStamp ?? noop_default;
var Console = _console?.Console ?? /* @__PURE__ */ notImplementedClass("console.Console");
var _times = /* @__PURE__ */ new Map();
var _stdoutErrorHandler = noop_default;
var _stderrErrorHandler = noop_default;

// ../../node_modules/.pnpm/@cloudflare+unenv-preset@2.0.2_unenv@2.0.0-rc.14_workerd@1.20250718.0/node_modules/@cloudflare/unenv-preset/dist/runtime/node/console.mjs
var workerdConsole = globalThis["console"];
var {
  assert,
  clear: clear2,
  // @ts-expect-error undocumented public API
  context,
  count: count2,
  countReset: countReset2,
  // @ts-expect-error undocumented public API
  createTask: createTask2,
  debug: debug2,
  dir: dir2,
  dirxml: dirxml2,
  error: error2,
  group: group2,
  groupCollapsed: groupCollapsed2,
  groupEnd: groupEnd2,
  info: info2,
  log: log2,
  profile: profile2,
  profileEnd: profileEnd2,
  table: table2,
  time: time2,
  timeEnd: timeEnd2,
  timeLog: timeLog2,
  timeStamp: timeStamp2,
  trace: trace2,
  warn: warn2
} = workerdConsole;
Object.assign(workerdConsole, {
  Console,
  _ignoreErrors,
  _stderr,
  _stderrErrorHandler,
  _stdout,
  _stdoutErrorHandler,
  _times
});
var console_default = workerdConsole;

// ../../node_modules/.pnpm/wrangler@3.114.17_@cloudflare+workers-types@4.20260203.0/node_modules/wrangler/_virtual_unenv_global_polyfill-@cloudflare-unenv-preset-node-console
globalThis.console = console_default;

// ../../node_modules/.pnpm/unenv@2.0.0-rc.14/node_modules/unenv/dist/runtime/node/internal/process/hrtime.mjs
var hrtime = /* @__PURE__ */ Object.assign(/* @__PURE__ */ __name(function hrtime2(startTime) {
  const now = Date.now();
  const seconds = Math.trunc(now / 1e3);
  const nanos = now % 1e3 * 1e6;
  if (startTime) {
    let diffSeconds = seconds - startTime[0];
    let diffNanos = nanos - startTime[0];
    if (diffNanos < 0) {
      diffSeconds = diffSeconds - 1;
      diffNanos = 1e9 + diffNanos;
    }
    return [diffSeconds, diffNanos];
  }
  return [seconds, nanos];
}, "hrtime"), { bigint: /* @__PURE__ */ __name(function bigint() {
  return BigInt(Date.now() * 1e6);
}, "bigint") });

// ../../node_modules/.pnpm/unenv@2.0.0-rc.14/node_modules/unenv/dist/runtime/node/internal/process/process.mjs
import { EventEmitter } from "node:events";

// ../../node_modules/.pnpm/unenv@2.0.0-rc.14/node_modules/unenv/dist/runtime/node/internal/tty/read-stream.mjs
import { Socket } from "node:net";
var ReadStream = class extends Socket {
  fd;
  constructor(fd) {
    super();
    this.fd = fd;
  }
  isRaw = false;
  setRawMode(mode) {
    this.isRaw = mode;
    return this;
  }
  isTTY = false;
};
__name(ReadStream, "ReadStream");

// ../../node_modules/.pnpm/unenv@2.0.0-rc.14/node_modules/unenv/dist/runtime/node/internal/tty/write-stream.mjs
import { Socket as Socket2 } from "node:net";
var WriteStream = class extends Socket2 {
  fd;
  constructor(fd) {
    super();
    this.fd = fd;
  }
  clearLine(dir3, callback) {
    callback && callback();
    return false;
  }
  clearScreenDown(callback) {
    callback && callback();
    return false;
  }
  cursorTo(x, y, callback) {
    callback && typeof callback === "function" && callback();
    return false;
  }
  moveCursor(dx, dy, callback) {
    callback && callback();
    return false;
  }
  getColorDepth(env2) {
    return 1;
  }
  hasColors(count3, env2) {
    return false;
  }
  getWindowSize() {
    return [this.columns, this.rows];
  }
  columns = 80;
  rows = 24;
  isTTY = false;
};
__name(WriteStream, "WriteStream");

// ../../node_modules/.pnpm/unenv@2.0.0-rc.14/node_modules/unenv/dist/runtime/node/internal/process/process.mjs
var Process = class extends EventEmitter {
  env;
  hrtime;
  nextTick;
  constructor(impl) {
    super();
    this.env = impl.env;
    this.hrtime = impl.hrtime;
    this.nextTick = impl.nextTick;
    for (const prop of [...Object.getOwnPropertyNames(Process.prototype), ...Object.getOwnPropertyNames(EventEmitter.prototype)]) {
      const value = this[prop];
      if (typeof value === "function") {
        this[prop] = value.bind(this);
      }
    }
  }
  emitWarning(warning, type, code) {
    console.warn(`${code ? `[${code}] ` : ""}${type ? `${type}: ` : ""}${warning}`);
  }
  emit(...args) {
    return super.emit(...args);
  }
  listeners(eventName) {
    return super.listeners(eventName);
  }
  #stdin;
  #stdout;
  #stderr;
  get stdin() {
    return this.#stdin ??= new ReadStream(0);
  }
  get stdout() {
    return this.#stdout ??= new WriteStream(1);
  }
  get stderr() {
    return this.#stderr ??= new WriteStream(2);
  }
  #cwd = "/";
  chdir(cwd2) {
    this.#cwd = cwd2;
  }
  cwd() {
    return this.#cwd;
  }
  arch = "";
  platform = "";
  argv = [];
  argv0 = "";
  execArgv = [];
  execPath = "";
  title = "";
  pid = 200;
  ppid = 100;
  get version() {
    return "";
  }
  get versions() {
    return {};
  }
  get allowedNodeEnvironmentFlags() {
    return /* @__PURE__ */ new Set();
  }
  get sourceMapsEnabled() {
    return false;
  }
  get debugPort() {
    return 0;
  }
  get throwDeprecation() {
    return false;
  }
  get traceDeprecation() {
    return false;
  }
  get features() {
    return {};
  }
  get release() {
    return {};
  }
  get connected() {
    return false;
  }
  get config() {
    return {};
  }
  get moduleLoadList() {
    return [];
  }
  constrainedMemory() {
    return 0;
  }
  availableMemory() {
    return 0;
  }
  uptime() {
    return 0;
  }
  resourceUsage() {
    return {};
  }
  ref() {
  }
  unref() {
  }
  umask() {
    throw createNotImplementedError("process.umask");
  }
  getBuiltinModule() {
    return void 0;
  }
  getActiveResourcesInfo() {
    throw createNotImplementedError("process.getActiveResourcesInfo");
  }
  exit() {
    throw createNotImplementedError("process.exit");
  }
  reallyExit() {
    throw createNotImplementedError("process.reallyExit");
  }
  kill() {
    throw createNotImplementedError("process.kill");
  }
  abort() {
    throw createNotImplementedError("process.abort");
  }
  dlopen() {
    throw createNotImplementedError("process.dlopen");
  }
  setSourceMapsEnabled() {
    throw createNotImplementedError("process.setSourceMapsEnabled");
  }
  loadEnvFile() {
    throw createNotImplementedError("process.loadEnvFile");
  }
  disconnect() {
    throw createNotImplementedError("process.disconnect");
  }
  cpuUsage() {
    throw createNotImplementedError("process.cpuUsage");
  }
  setUncaughtExceptionCaptureCallback() {
    throw createNotImplementedError("process.setUncaughtExceptionCaptureCallback");
  }
  hasUncaughtExceptionCaptureCallback() {
    throw createNotImplementedError("process.hasUncaughtExceptionCaptureCallback");
  }
  initgroups() {
    throw createNotImplementedError("process.initgroups");
  }
  openStdin() {
    throw createNotImplementedError("process.openStdin");
  }
  assert() {
    throw createNotImplementedError("process.assert");
  }
  binding() {
    throw createNotImplementedError("process.binding");
  }
  permission = { has: /* @__PURE__ */ notImplemented("process.permission.has") };
  report = {
    directory: "",
    filename: "",
    signal: "SIGUSR2",
    compact: false,
    reportOnFatalError: false,
    reportOnSignal: false,
    reportOnUncaughtException: false,
    getReport: /* @__PURE__ */ notImplemented("process.report.getReport"),
    writeReport: /* @__PURE__ */ notImplemented("process.report.writeReport")
  };
  finalization = {
    register: /* @__PURE__ */ notImplemented("process.finalization.register"),
    unregister: /* @__PURE__ */ notImplemented("process.finalization.unregister"),
    registerBeforeExit: /* @__PURE__ */ notImplemented("process.finalization.registerBeforeExit")
  };
  memoryUsage = Object.assign(() => ({
    arrayBuffers: 0,
    rss: 0,
    external: 0,
    heapTotal: 0,
    heapUsed: 0
  }), { rss: () => 0 });
  mainModule = void 0;
  domain = void 0;
  send = void 0;
  exitCode = void 0;
  channel = void 0;
  getegid = void 0;
  geteuid = void 0;
  getgid = void 0;
  getgroups = void 0;
  getuid = void 0;
  setegid = void 0;
  seteuid = void 0;
  setgid = void 0;
  setgroups = void 0;
  setuid = void 0;
  _events = void 0;
  _eventsCount = void 0;
  _exiting = void 0;
  _maxListeners = void 0;
  _debugEnd = void 0;
  _debugProcess = void 0;
  _fatalException = void 0;
  _getActiveHandles = void 0;
  _getActiveRequests = void 0;
  _kill = void 0;
  _preload_modules = void 0;
  _rawDebug = void 0;
  _startProfilerIdleNotifier = void 0;
  _stopProfilerIdleNotifier = void 0;
  _tickCallback = void 0;
  _disconnect = void 0;
  _handleQueue = void 0;
  _pendingMessage = void 0;
  _channel = void 0;
  _send = void 0;
  _linkedBinding = void 0;
};
__name(Process, "Process");

// ../../node_modules/.pnpm/@cloudflare+unenv-preset@2.0.2_unenv@2.0.0-rc.14_workerd@1.20250718.0/node_modules/@cloudflare/unenv-preset/dist/runtime/node/process.mjs
var globalProcess = globalThis["process"];
var getBuiltinModule = globalProcess.getBuiltinModule;
var { exit, platform, nextTick } = getBuiltinModule(
  "node:process"
);
var unenvProcess = new Process({
  env: globalProcess.env,
  hrtime,
  nextTick
});
var {
  abort,
  addListener,
  allowedNodeEnvironmentFlags,
  hasUncaughtExceptionCaptureCallback,
  setUncaughtExceptionCaptureCallback,
  loadEnvFile,
  sourceMapsEnabled,
  arch,
  argv,
  argv0,
  chdir,
  config,
  connected,
  constrainedMemory,
  availableMemory,
  cpuUsage,
  cwd,
  debugPort,
  dlopen,
  disconnect,
  emit,
  emitWarning,
  env,
  eventNames,
  execArgv,
  execPath,
  finalization,
  features,
  getActiveResourcesInfo,
  getMaxListeners,
  hrtime: hrtime3,
  kill,
  listeners,
  listenerCount,
  memoryUsage,
  on,
  off,
  once,
  pid,
  ppid,
  prependListener,
  prependOnceListener,
  rawListeners,
  release,
  removeAllListeners,
  removeListener,
  report,
  resourceUsage,
  setMaxListeners,
  setSourceMapsEnabled,
  stderr,
  stdin,
  stdout,
  title,
  throwDeprecation,
  traceDeprecation,
  umask,
  uptime,
  version,
  versions,
  domain,
  initgroups,
  moduleLoadList,
  reallyExit,
  openStdin,
  assert: assert2,
  binding,
  send,
  exitCode,
  channel,
  getegid,
  geteuid,
  getgid,
  getgroups,
  getuid,
  setegid,
  seteuid,
  setgid,
  setgroups,
  setuid,
  permission,
  mainModule,
  _events,
  _eventsCount,
  _exiting,
  _maxListeners,
  _debugEnd,
  _debugProcess,
  _fatalException,
  _getActiveHandles,
  _getActiveRequests,
  _kill,
  _preload_modules,
  _rawDebug,
  _startProfilerIdleNotifier,
  _stopProfilerIdleNotifier,
  _tickCallback,
  _disconnect,
  _handleQueue,
  _pendingMessage,
  _channel,
  _send,
  _linkedBinding
} = unenvProcess;
var _process = {
  abort,
  addListener,
  allowedNodeEnvironmentFlags,
  hasUncaughtExceptionCaptureCallback,
  setUncaughtExceptionCaptureCallback,
  loadEnvFile,
  sourceMapsEnabled,
  arch,
  argv,
  argv0,
  chdir,
  config,
  connected,
  constrainedMemory,
  availableMemory,
  cpuUsage,
  cwd,
  debugPort,
  dlopen,
  disconnect,
  emit,
  emitWarning,
  env,
  eventNames,
  execArgv,
  execPath,
  exit,
  finalization,
  features,
  getBuiltinModule,
  getActiveResourcesInfo,
  getMaxListeners,
  hrtime: hrtime3,
  kill,
  listeners,
  listenerCount,
  memoryUsage,
  nextTick,
  on,
  off,
  once,
  pid,
  platform,
  ppid,
  prependListener,
  prependOnceListener,
  rawListeners,
  release,
  removeAllListeners,
  removeListener,
  report,
  resourceUsage,
  setMaxListeners,
  setSourceMapsEnabled,
  stderr,
  stdin,
  stdout,
  title,
  throwDeprecation,
  traceDeprecation,
  umask,
  uptime,
  version,
  versions,
  // @ts-expect-error old API
  domain,
  initgroups,
  moduleLoadList,
  reallyExit,
  openStdin,
  assert: assert2,
  binding,
  send,
  exitCode,
  channel,
  getegid,
  geteuid,
  getgid,
  getgroups,
  getuid,
  setegid,
  seteuid,
  setgid,
  setgroups,
  setuid,
  permission,
  mainModule,
  _events,
  _eventsCount,
  _exiting,
  _maxListeners,
  _debugEnd,
  _debugProcess,
  _fatalException,
  _getActiveHandles,
  _getActiveRequests,
  _kill,
  _preload_modules,
  _rawDebug,
  _startProfilerIdleNotifier,
  _stopProfilerIdleNotifier,
  _tickCallback,
  _disconnect,
  _handleQueue,
  _pendingMessage,
  _channel,
  _send,
  _linkedBinding
};
var process_default = _process;

// ../../node_modules/.pnpm/wrangler@3.114.17_@cloudflare+workers-types@4.20260203.0/node_modules/wrangler/_virtual_unenv_global_polyfill-@cloudflare-unenv-preset-node-process
globalThis.process = process_default;

// ../types/dist/entity.js
var ENTITY_ID_PATTERNS = {
  item: /^Q\d+$/,
  property: /^P\d+$/,
  lexeme: /^L\d+$/,
  form: /^L\d+-F\d+$/,
  sense: /^L\d+-S\d+$/
};
function isValidEntityId(id) {
  return ENTITY_ID_PATTERNS.item.test(id) || ENTITY_ID_PATTERNS.property.test(id) || ENTITY_ID_PATTERNS.lexeme.test(id);
}
__name(isValidEntityId, "isValidEntityId");
function isItemId(id) {
  return ENTITY_ID_PATTERNS.item.test(id);
}
__name(isItemId, "isItemId");
function isPropertyId(id) {
  return ENTITY_ID_PATTERNS.property.test(id);
}
__name(isPropertyId, "isPropertyId");
function isLexemeId(id) {
  return ENTITY_ID_PATTERNS.lexeme.test(id);
}
__name(isLexemeId, "isLexemeId");
function getEntityType(id) {
  if (isItemId(id))
    return "item";
  if (isPropertyId(id))
    return "property";
  if (isLexemeId(id))
    return "lexeme";
  return null;
}
__name(getEntityType, "getEntityType");
function getNumericId(id) {
  const match = id.match(/^[QPL](\d+)$/);
  return match ? parseInt(match[1], 10) : null;
}
__name(getNumericId, "getNumericId");
function getLabel(entity, language, fallback = "en") {
  return entity.labels[language]?.value ?? entity.labels[fallback]?.value ?? null;
}
__name(getLabel, "getLabel");

// ../types/dist/value.js
var TimePrecision;
(function(TimePrecision2) {
  TimePrecision2[TimePrecision2["BillionYears"] = 0] = "BillionYears";
  TimePrecision2[TimePrecision2["HundredMillionYears"] = 1] = "HundredMillionYears";
  TimePrecision2[TimePrecision2["TenMillionYears"] = 2] = "TenMillionYears";
  TimePrecision2[TimePrecision2["MillionYears"] = 3] = "MillionYears";
  TimePrecision2[TimePrecision2["HundredThousandYears"] = 4] = "HundredThousandYears";
  TimePrecision2[TimePrecision2["TenThousandYears"] = 5] = "TenThousandYears";
  TimePrecision2[TimePrecision2["Millennium"] = 6] = "Millennium";
  TimePrecision2[TimePrecision2["Century"] = 7] = "Century";
  TimePrecision2[TimePrecision2["Decade"] = 8] = "Decade";
  TimePrecision2[TimePrecision2["Year"] = 9] = "Year";
  TimePrecision2[TimePrecision2["Month"] = 10] = "Month";
  TimePrecision2[TimePrecision2["Day"] = 11] = "Day";
  TimePrecision2[TimePrecision2["Hour"] = 12] = "Hour";
  TimePrecision2[TimePrecision2["Minute"] = 13] = "Minute";
  TimePrecision2[TimePrecision2["Second"] = 14] = "Second";
})(TimePrecision || (TimePrecision = {}));

// ../../node_modules/.pnpm/zod@3.25.76/node_modules/zod/v3/external.js
var external_exports = {};
__export(external_exports, {
  BRAND: () => BRAND,
  DIRTY: () => DIRTY,
  EMPTY_PATH: () => EMPTY_PATH,
  INVALID: () => INVALID,
  NEVER: () => NEVER,
  OK: () => OK,
  ParseStatus: () => ParseStatus,
  Schema: () => ZodType,
  ZodAny: () => ZodAny,
  ZodArray: () => ZodArray,
  ZodBigInt: () => ZodBigInt,
  ZodBoolean: () => ZodBoolean,
  ZodBranded: () => ZodBranded,
  ZodCatch: () => ZodCatch,
  ZodDate: () => ZodDate,
  ZodDefault: () => ZodDefault,
  ZodDiscriminatedUnion: () => ZodDiscriminatedUnion,
  ZodEffects: () => ZodEffects,
  ZodEnum: () => ZodEnum,
  ZodError: () => ZodError,
  ZodFirstPartyTypeKind: () => ZodFirstPartyTypeKind,
  ZodFunction: () => ZodFunction,
  ZodIntersection: () => ZodIntersection,
  ZodIssueCode: () => ZodIssueCode,
  ZodLazy: () => ZodLazy,
  ZodLiteral: () => ZodLiteral,
  ZodMap: () => ZodMap,
  ZodNaN: () => ZodNaN,
  ZodNativeEnum: () => ZodNativeEnum,
  ZodNever: () => ZodNever,
  ZodNull: () => ZodNull,
  ZodNullable: () => ZodNullable,
  ZodNumber: () => ZodNumber,
  ZodObject: () => ZodObject,
  ZodOptional: () => ZodOptional,
  ZodParsedType: () => ZodParsedType,
  ZodPipeline: () => ZodPipeline,
  ZodPromise: () => ZodPromise,
  ZodReadonly: () => ZodReadonly,
  ZodRecord: () => ZodRecord,
  ZodSchema: () => ZodType,
  ZodSet: () => ZodSet,
  ZodString: () => ZodString,
  ZodSymbol: () => ZodSymbol,
  ZodTransformer: () => ZodEffects,
  ZodTuple: () => ZodTuple,
  ZodType: () => ZodType,
  ZodUndefined: () => ZodUndefined,
  ZodUnion: () => ZodUnion,
  ZodUnknown: () => ZodUnknown,
  ZodVoid: () => ZodVoid,
  addIssueToContext: () => addIssueToContext,
  any: () => anyType,
  array: () => arrayType,
  bigint: () => bigIntType,
  boolean: () => booleanType,
  coerce: () => coerce,
  custom: () => custom,
  date: () => dateType,
  datetimeRegex: () => datetimeRegex,
  defaultErrorMap: () => en_default,
  discriminatedUnion: () => discriminatedUnionType,
  effect: () => effectsType,
  enum: () => enumType,
  function: () => functionType,
  getErrorMap: () => getErrorMap,
  getParsedType: () => getParsedType,
  instanceof: () => instanceOfType,
  intersection: () => intersectionType,
  isAborted: () => isAborted,
  isAsync: () => isAsync,
  isDirty: () => isDirty,
  isValid: () => isValid,
  late: () => late,
  lazy: () => lazyType,
  literal: () => literalType,
  makeIssue: () => makeIssue,
  map: () => mapType,
  nan: () => nanType,
  nativeEnum: () => nativeEnumType,
  never: () => neverType,
  null: () => nullType,
  nullable: () => nullableType,
  number: () => numberType,
  object: () => objectType,
  objectUtil: () => objectUtil,
  oboolean: () => oboolean,
  onumber: () => onumber,
  optional: () => optionalType,
  ostring: () => ostring,
  pipeline: () => pipelineType,
  preprocess: () => preprocessType,
  promise: () => promiseType,
  quotelessJson: () => quotelessJson,
  record: () => recordType,
  set: () => setType,
  setErrorMap: () => setErrorMap,
  strictObject: () => strictObjectType,
  string: () => stringType,
  symbol: () => symbolType,
  transformer: () => effectsType,
  tuple: () => tupleType,
  undefined: () => undefinedType,
  union: () => unionType,
  unknown: () => unknownType,
  util: () => util,
  void: () => voidType
});

// ../../node_modules/.pnpm/zod@3.25.76/node_modules/zod/v3/helpers/util.js
var util;
(function(util2) {
  util2.assertEqual = (_) => {
  };
  function assertIs(_arg) {
  }
  __name(assertIs, "assertIs");
  util2.assertIs = assertIs;
  function assertNever(_x) {
    throw new Error();
  }
  __name(assertNever, "assertNever");
  util2.assertNever = assertNever;
  util2.arrayToEnum = (items) => {
    const obj = {};
    for (const item of items) {
      obj[item] = item;
    }
    return obj;
  };
  util2.getValidEnumValues = (obj) => {
    const validKeys = util2.objectKeys(obj).filter((k) => typeof obj[obj[k]] !== "number");
    const filtered = {};
    for (const k of validKeys) {
      filtered[k] = obj[k];
    }
    return util2.objectValues(filtered);
  };
  util2.objectValues = (obj) => {
    return util2.objectKeys(obj).map(function(e) {
      return obj[e];
    });
  };
  util2.objectKeys = typeof Object.keys === "function" ? (obj) => Object.keys(obj) : (object) => {
    const keys = [];
    for (const key in object) {
      if (Object.prototype.hasOwnProperty.call(object, key)) {
        keys.push(key);
      }
    }
    return keys;
  };
  util2.find = (arr, checker) => {
    for (const item of arr) {
      if (checker(item))
        return item;
    }
    return void 0;
  };
  util2.isInteger = typeof Number.isInteger === "function" ? (val) => Number.isInteger(val) : (val) => typeof val === "number" && Number.isFinite(val) && Math.floor(val) === val;
  function joinValues(array, separator = " | ") {
    return array.map((val) => typeof val === "string" ? `'${val}'` : val).join(separator);
  }
  __name(joinValues, "joinValues");
  util2.joinValues = joinValues;
  util2.jsonStringifyReplacer = (_, value) => {
    if (typeof value === "bigint") {
      return value.toString();
    }
    return value;
  };
})(util || (util = {}));
var objectUtil;
(function(objectUtil2) {
  objectUtil2.mergeShapes = (first, second) => {
    return {
      ...first,
      ...second
      // second overwrites first
    };
  };
})(objectUtil || (objectUtil = {}));
var ZodParsedType = util.arrayToEnum([
  "string",
  "nan",
  "number",
  "integer",
  "float",
  "boolean",
  "date",
  "bigint",
  "symbol",
  "function",
  "undefined",
  "null",
  "array",
  "object",
  "unknown",
  "promise",
  "void",
  "never",
  "map",
  "set"
]);
var getParsedType = /* @__PURE__ */ __name((data) => {
  const t = typeof data;
  switch (t) {
    case "undefined":
      return ZodParsedType.undefined;
    case "string":
      return ZodParsedType.string;
    case "number":
      return Number.isNaN(data) ? ZodParsedType.nan : ZodParsedType.number;
    case "boolean":
      return ZodParsedType.boolean;
    case "function":
      return ZodParsedType.function;
    case "bigint":
      return ZodParsedType.bigint;
    case "symbol":
      return ZodParsedType.symbol;
    case "object":
      if (Array.isArray(data)) {
        return ZodParsedType.array;
      }
      if (data === null) {
        return ZodParsedType.null;
      }
      if (data.then && typeof data.then === "function" && data.catch && typeof data.catch === "function") {
        return ZodParsedType.promise;
      }
      if (typeof Map !== "undefined" && data instanceof Map) {
        return ZodParsedType.map;
      }
      if (typeof Set !== "undefined" && data instanceof Set) {
        return ZodParsedType.set;
      }
      if (typeof Date !== "undefined" && data instanceof Date) {
        return ZodParsedType.date;
      }
      return ZodParsedType.object;
    default:
      return ZodParsedType.unknown;
  }
}, "getParsedType");

// ../../node_modules/.pnpm/zod@3.25.76/node_modules/zod/v3/ZodError.js
var ZodIssueCode = util.arrayToEnum([
  "invalid_type",
  "invalid_literal",
  "custom",
  "invalid_union",
  "invalid_union_discriminator",
  "invalid_enum_value",
  "unrecognized_keys",
  "invalid_arguments",
  "invalid_return_type",
  "invalid_date",
  "invalid_string",
  "too_small",
  "too_big",
  "invalid_intersection_types",
  "not_multiple_of",
  "not_finite"
]);
var quotelessJson = /* @__PURE__ */ __name((obj) => {
  const json = JSON.stringify(obj, null, 2);
  return json.replace(/"([^"]+)":/g, "$1:");
}, "quotelessJson");
var ZodError = class extends Error {
  get errors() {
    return this.issues;
  }
  constructor(issues) {
    super();
    this.issues = [];
    this.addIssue = (sub) => {
      this.issues = [...this.issues, sub];
    };
    this.addIssues = (subs = []) => {
      this.issues = [...this.issues, ...subs];
    };
    const actualProto = new.target.prototype;
    if (Object.setPrototypeOf) {
      Object.setPrototypeOf(this, actualProto);
    } else {
      this.__proto__ = actualProto;
    }
    this.name = "ZodError";
    this.issues = issues;
  }
  format(_mapper) {
    const mapper = _mapper || function(issue) {
      return issue.message;
    };
    const fieldErrors = { _errors: [] };
    const processError = /* @__PURE__ */ __name((error3) => {
      for (const issue of error3.issues) {
        if (issue.code === "invalid_union") {
          issue.unionErrors.map(processError);
        } else if (issue.code === "invalid_return_type") {
          processError(issue.returnTypeError);
        } else if (issue.code === "invalid_arguments") {
          processError(issue.argumentsError);
        } else if (issue.path.length === 0) {
          fieldErrors._errors.push(mapper(issue));
        } else {
          let curr = fieldErrors;
          let i = 0;
          while (i < issue.path.length) {
            const el = issue.path[i];
            const terminal = i === issue.path.length - 1;
            if (!terminal) {
              curr[el] = curr[el] || { _errors: [] };
            } else {
              curr[el] = curr[el] || { _errors: [] };
              curr[el]._errors.push(mapper(issue));
            }
            curr = curr[el];
            i++;
          }
        }
      }
    }, "processError");
    processError(this);
    return fieldErrors;
  }
  static assert(value) {
    if (!(value instanceof ZodError)) {
      throw new Error(`Not a ZodError: ${value}`);
    }
  }
  toString() {
    return this.message;
  }
  get message() {
    return JSON.stringify(this.issues, util.jsonStringifyReplacer, 2);
  }
  get isEmpty() {
    return this.issues.length === 0;
  }
  flatten(mapper = (issue) => issue.message) {
    const fieldErrors = {};
    const formErrors = [];
    for (const sub of this.issues) {
      if (sub.path.length > 0) {
        const firstEl = sub.path[0];
        fieldErrors[firstEl] = fieldErrors[firstEl] || [];
        fieldErrors[firstEl].push(mapper(sub));
      } else {
        formErrors.push(mapper(sub));
      }
    }
    return { formErrors, fieldErrors };
  }
  get formErrors() {
    return this.flatten();
  }
};
__name(ZodError, "ZodError");
ZodError.create = (issues) => {
  const error3 = new ZodError(issues);
  return error3;
};

// ../../node_modules/.pnpm/zod@3.25.76/node_modules/zod/v3/locales/en.js
var errorMap = /* @__PURE__ */ __name((issue, _ctx) => {
  let message;
  switch (issue.code) {
    case ZodIssueCode.invalid_type:
      if (issue.received === ZodParsedType.undefined) {
        message = "Required";
      } else {
        message = `Expected ${issue.expected}, received ${issue.received}`;
      }
      break;
    case ZodIssueCode.invalid_literal:
      message = `Invalid literal value, expected ${JSON.stringify(issue.expected, util.jsonStringifyReplacer)}`;
      break;
    case ZodIssueCode.unrecognized_keys:
      message = `Unrecognized key(s) in object: ${util.joinValues(issue.keys, ", ")}`;
      break;
    case ZodIssueCode.invalid_union:
      message = `Invalid input`;
      break;
    case ZodIssueCode.invalid_union_discriminator:
      message = `Invalid discriminator value. Expected ${util.joinValues(issue.options)}`;
      break;
    case ZodIssueCode.invalid_enum_value:
      message = `Invalid enum value. Expected ${util.joinValues(issue.options)}, received '${issue.received}'`;
      break;
    case ZodIssueCode.invalid_arguments:
      message = `Invalid function arguments`;
      break;
    case ZodIssueCode.invalid_return_type:
      message = `Invalid function return type`;
      break;
    case ZodIssueCode.invalid_date:
      message = `Invalid date`;
      break;
    case ZodIssueCode.invalid_string:
      if (typeof issue.validation === "object") {
        if ("includes" in issue.validation) {
          message = `Invalid input: must include "${issue.validation.includes}"`;
          if (typeof issue.validation.position === "number") {
            message = `${message} at one or more positions greater than or equal to ${issue.validation.position}`;
          }
        } else if ("startsWith" in issue.validation) {
          message = `Invalid input: must start with "${issue.validation.startsWith}"`;
        } else if ("endsWith" in issue.validation) {
          message = `Invalid input: must end with "${issue.validation.endsWith}"`;
        } else {
          util.assertNever(issue.validation);
        }
      } else if (issue.validation !== "regex") {
        message = `Invalid ${issue.validation}`;
      } else {
        message = "Invalid";
      }
      break;
    case ZodIssueCode.too_small:
      if (issue.type === "array")
        message = `Array must contain ${issue.exact ? "exactly" : issue.inclusive ? `at least` : `more than`} ${issue.minimum} element(s)`;
      else if (issue.type === "string")
        message = `String must contain ${issue.exact ? "exactly" : issue.inclusive ? `at least` : `over`} ${issue.minimum} character(s)`;
      else if (issue.type === "number")
        message = `Number must be ${issue.exact ? `exactly equal to ` : issue.inclusive ? `greater than or equal to ` : `greater than `}${issue.minimum}`;
      else if (issue.type === "bigint")
        message = `Number must be ${issue.exact ? `exactly equal to ` : issue.inclusive ? `greater than or equal to ` : `greater than `}${issue.minimum}`;
      else if (issue.type === "date")
        message = `Date must be ${issue.exact ? `exactly equal to ` : issue.inclusive ? `greater than or equal to ` : `greater than `}${new Date(Number(issue.minimum))}`;
      else
        message = "Invalid input";
      break;
    case ZodIssueCode.too_big:
      if (issue.type === "array")
        message = `Array must contain ${issue.exact ? `exactly` : issue.inclusive ? `at most` : `less than`} ${issue.maximum} element(s)`;
      else if (issue.type === "string")
        message = `String must contain ${issue.exact ? `exactly` : issue.inclusive ? `at most` : `under`} ${issue.maximum} character(s)`;
      else if (issue.type === "number")
        message = `Number must be ${issue.exact ? `exactly` : issue.inclusive ? `less than or equal to` : `less than`} ${issue.maximum}`;
      else if (issue.type === "bigint")
        message = `BigInt must be ${issue.exact ? `exactly` : issue.inclusive ? `less than or equal to` : `less than`} ${issue.maximum}`;
      else if (issue.type === "date")
        message = `Date must be ${issue.exact ? `exactly` : issue.inclusive ? `smaller than or equal to` : `smaller than`} ${new Date(Number(issue.maximum))}`;
      else
        message = "Invalid input";
      break;
    case ZodIssueCode.custom:
      message = `Invalid input`;
      break;
    case ZodIssueCode.invalid_intersection_types:
      message = `Intersection results could not be merged`;
      break;
    case ZodIssueCode.not_multiple_of:
      message = `Number must be a multiple of ${issue.multipleOf}`;
      break;
    case ZodIssueCode.not_finite:
      message = "Number must be finite";
      break;
    default:
      message = _ctx.defaultError;
      util.assertNever(issue);
  }
  return { message };
}, "errorMap");
var en_default = errorMap;

// ../../node_modules/.pnpm/zod@3.25.76/node_modules/zod/v3/errors.js
var overrideErrorMap = en_default;
function setErrorMap(map) {
  overrideErrorMap = map;
}
__name(setErrorMap, "setErrorMap");
function getErrorMap() {
  return overrideErrorMap;
}
__name(getErrorMap, "getErrorMap");

// ../../node_modules/.pnpm/zod@3.25.76/node_modules/zod/v3/helpers/parseUtil.js
var makeIssue = /* @__PURE__ */ __name((params) => {
  const { data, path, errorMaps, issueData } = params;
  const fullPath = [...path, ...issueData.path || []];
  const fullIssue = {
    ...issueData,
    path: fullPath
  };
  if (issueData.message !== void 0) {
    return {
      ...issueData,
      path: fullPath,
      message: issueData.message
    };
  }
  let errorMessage = "";
  const maps = errorMaps.filter((m) => !!m).slice().reverse();
  for (const map of maps) {
    errorMessage = map(fullIssue, { data, defaultError: errorMessage }).message;
  }
  return {
    ...issueData,
    path: fullPath,
    message: errorMessage
  };
}, "makeIssue");
var EMPTY_PATH = [];
function addIssueToContext(ctx, issueData) {
  const overrideMap = getErrorMap();
  const issue = makeIssue({
    issueData,
    data: ctx.data,
    path: ctx.path,
    errorMaps: [
      ctx.common.contextualErrorMap,
      // contextual error map is first priority
      ctx.schemaErrorMap,
      // then schema-bound map if available
      overrideMap,
      // then global override map
      overrideMap === en_default ? void 0 : en_default
      // then global default map
    ].filter((x) => !!x)
  });
  ctx.common.issues.push(issue);
}
__name(addIssueToContext, "addIssueToContext");
var ParseStatus = class {
  constructor() {
    this.value = "valid";
  }
  dirty() {
    if (this.value === "valid")
      this.value = "dirty";
  }
  abort() {
    if (this.value !== "aborted")
      this.value = "aborted";
  }
  static mergeArray(status, results) {
    const arrayValue = [];
    for (const s of results) {
      if (s.status === "aborted")
        return INVALID;
      if (s.status === "dirty")
        status.dirty();
      arrayValue.push(s.value);
    }
    return { status: status.value, value: arrayValue };
  }
  static async mergeObjectAsync(status, pairs) {
    const syncPairs = [];
    for (const pair of pairs) {
      const key = await pair.key;
      const value = await pair.value;
      syncPairs.push({
        key,
        value
      });
    }
    return ParseStatus.mergeObjectSync(status, syncPairs);
  }
  static mergeObjectSync(status, pairs) {
    const finalObject = {};
    for (const pair of pairs) {
      const { key, value } = pair;
      if (key.status === "aborted")
        return INVALID;
      if (value.status === "aborted")
        return INVALID;
      if (key.status === "dirty")
        status.dirty();
      if (value.status === "dirty")
        status.dirty();
      if (key.value !== "__proto__" && (typeof value.value !== "undefined" || pair.alwaysSet)) {
        finalObject[key.value] = value.value;
      }
    }
    return { status: status.value, value: finalObject };
  }
};
__name(ParseStatus, "ParseStatus");
var INVALID = Object.freeze({
  status: "aborted"
});
var DIRTY = /* @__PURE__ */ __name((value) => ({ status: "dirty", value }), "DIRTY");
var OK = /* @__PURE__ */ __name((value) => ({ status: "valid", value }), "OK");
var isAborted = /* @__PURE__ */ __name((x) => x.status === "aborted", "isAborted");
var isDirty = /* @__PURE__ */ __name((x) => x.status === "dirty", "isDirty");
var isValid = /* @__PURE__ */ __name((x) => x.status === "valid", "isValid");
var isAsync = /* @__PURE__ */ __name((x) => typeof Promise !== "undefined" && x instanceof Promise, "isAsync");

// ../../node_modules/.pnpm/zod@3.25.76/node_modules/zod/v3/helpers/errorUtil.js
var errorUtil;
(function(errorUtil2) {
  errorUtil2.errToObj = (message) => typeof message === "string" ? { message } : message || {};
  errorUtil2.toString = (message) => typeof message === "string" ? message : message?.message;
})(errorUtil || (errorUtil = {}));

// ../../node_modules/.pnpm/zod@3.25.76/node_modules/zod/v3/types.js
var ParseInputLazyPath = class {
  constructor(parent, value, path, key) {
    this._cachedPath = [];
    this.parent = parent;
    this.data = value;
    this._path = path;
    this._key = key;
  }
  get path() {
    if (!this._cachedPath.length) {
      if (Array.isArray(this._key)) {
        this._cachedPath.push(...this._path, ...this._key);
      } else {
        this._cachedPath.push(...this._path, this._key);
      }
    }
    return this._cachedPath;
  }
};
__name(ParseInputLazyPath, "ParseInputLazyPath");
var handleResult = /* @__PURE__ */ __name((ctx, result) => {
  if (isValid(result)) {
    return { success: true, data: result.value };
  } else {
    if (!ctx.common.issues.length) {
      throw new Error("Validation failed but no issues detected.");
    }
    return {
      success: false,
      get error() {
        if (this._error)
          return this._error;
        const error3 = new ZodError(ctx.common.issues);
        this._error = error3;
        return this._error;
      }
    };
  }
}, "handleResult");
function processCreateParams(params) {
  if (!params)
    return {};
  const { errorMap: errorMap2, invalid_type_error, required_error, description } = params;
  if (errorMap2 && (invalid_type_error || required_error)) {
    throw new Error(`Can't use "invalid_type_error" or "required_error" in conjunction with custom error map.`);
  }
  if (errorMap2)
    return { errorMap: errorMap2, description };
  const customMap = /* @__PURE__ */ __name((iss, ctx) => {
    const { message } = params;
    if (iss.code === "invalid_enum_value") {
      return { message: message ?? ctx.defaultError };
    }
    if (typeof ctx.data === "undefined") {
      return { message: message ?? required_error ?? ctx.defaultError };
    }
    if (iss.code !== "invalid_type")
      return { message: ctx.defaultError };
    return { message: message ?? invalid_type_error ?? ctx.defaultError };
  }, "customMap");
  return { errorMap: customMap, description };
}
__name(processCreateParams, "processCreateParams");
var ZodType = class {
  get description() {
    return this._def.description;
  }
  _getType(input) {
    return getParsedType(input.data);
  }
  _getOrReturnCtx(input, ctx) {
    return ctx || {
      common: input.parent.common,
      data: input.data,
      parsedType: getParsedType(input.data),
      schemaErrorMap: this._def.errorMap,
      path: input.path,
      parent: input.parent
    };
  }
  _processInputParams(input) {
    return {
      status: new ParseStatus(),
      ctx: {
        common: input.parent.common,
        data: input.data,
        parsedType: getParsedType(input.data),
        schemaErrorMap: this._def.errorMap,
        path: input.path,
        parent: input.parent
      }
    };
  }
  _parseSync(input) {
    const result = this._parse(input);
    if (isAsync(result)) {
      throw new Error("Synchronous parse encountered promise.");
    }
    return result;
  }
  _parseAsync(input) {
    const result = this._parse(input);
    return Promise.resolve(result);
  }
  parse(data, params) {
    const result = this.safeParse(data, params);
    if (result.success)
      return result.data;
    throw result.error;
  }
  safeParse(data, params) {
    const ctx = {
      common: {
        issues: [],
        async: params?.async ?? false,
        contextualErrorMap: params?.errorMap
      },
      path: params?.path || [],
      schemaErrorMap: this._def.errorMap,
      parent: null,
      data,
      parsedType: getParsedType(data)
    };
    const result = this._parseSync({ data, path: ctx.path, parent: ctx });
    return handleResult(ctx, result);
  }
  "~validate"(data) {
    const ctx = {
      common: {
        issues: [],
        async: !!this["~standard"].async
      },
      path: [],
      schemaErrorMap: this._def.errorMap,
      parent: null,
      data,
      parsedType: getParsedType(data)
    };
    if (!this["~standard"].async) {
      try {
        const result = this._parseSync({ data, path: [], parent: ctx });
        return isValid(result) ? {
          value: result.value
        } : {
          issues: ctx.common.issues
        };
      } catch (err) {
        if (err?.message?.toLowerCase()?.includes("encountered")) {
          this["~standard"].async = true;
        }
        ctx.common = {
          issues: [],
          async: true
        };
      }
    }
    return this._parseAsync({ data, path: [], parent: ctx }).then((result) => isValid(result) ? {
      value: result.value
    } : {
      issues: ctx.common.issues
    });
  }
  async parseAsync(data, params) {
    const result = await this.safeParseAsync(data, params);
    if (result.success)
      return result.data;
    throw result.error;
  }
  async safeParseAsync(data, params) {
    const ctx = {
      common: {
        issues: [],
        contextualErrorMap: params?.errorMap,
        async: true
      },
      path: params?.path || [],
      schemaErrorMap: this._def.errorMap,
      parent: null,
      data,
      parsedType: getParsedType(data)
    };
    const maybeAsyncResult = this._parse({ data, path: ctx.path, parent: ctx });
    const result = await (isAsync(maybeAsyncResult) ? maybeAsyncResult : Promise.resolve(maybeAsyncResult));
    return handleResult(ctx, result);
  }
  refine(check, message) {
    const getIssueProperties = /* @__PURE__ */ __name((val) => {
      if (typeof message === "string" || typeof message === "undefined") {
        return { message };
      } else if (typeof message === "function") {
        return message(val);
      } else {
        return message;
      }
    }, "getIssueProperties");
    return this._refinement((val, ctx) => {
      const result = check(val);
      const setError = /* @__PURE__ */ __name(() => ctx.addIssue({
        code: ZodIssueCode.custom,
        ...getIssueProperties(val)
      }), "setError");
      if (typeof Promise !== "undefined" && result instanceof Promise) {
        return result.then((data) => {
          if (!data) {
            setError();
            return false;
          } else {
            return true;
          }
        });
      }
      if (!result) {
        setError();
        return false;
      } else {
        return true;
      }
    });
  }
  refinement(check, refinementData) {
    return this._refinement((val, ctx) => {
      if (!check(val)) {
        ctx.addIssue(typeof refinementData === "function" ? refinementData(val, ctx) : refinementData);
        return false;
      } else {
        return true;
      }
    });
  }
  _refinement(refinement) {
    return new ZodEffects({
      schema: this,
      typeName: ZodFirstPartyTypeKind.ZodEffects,
      effect: { type: "refinement", refinement }
    });
  }
  superRefine(refinement) {
    return this._refinement(refinement);
  }
  constructor(def) {
    this.spa = this.safeParseAsync;
    this._def = def;
    this.parse = this.parse.bind(this);
    this.safeParse = this.safeParse.bind(this);
    this.parseAsync = this.parseAsync.bind(this);
    this.safeParseAsync = this.safeParseAsync.bind(this);
    this.spa = this.spa.bind(this);
    this.refine = this.refine.bind(this);
    this.refinement = this.refinement.bind(this);
    this.superRefine = this.superRefine.bind(this);
    this.optional = this.optional.bind(this);
    this.nullable = this.nullable.bind(this);
    this.nullish = this.nullish.bind(this);
    this.array = this.array.bind(this);
    this.promise = this.promise.bind(this);
    this.or = this.or.bind(this);
    this.and = this.and.bind(this);
    this.transform = this.transform.bind(this);
    this.brand = this.brand.bind(this);
    this.default = this.default.bind(this);
    this.catch = this.catch.bind(this);
    this.describe = this.describe.bind(this);
    this.pipe = this.pipe.bind(this);
    this.readonly = this.readonly.bind(this);
    this.isNullable = this.isNullable.bind(this);
    this.isOptional = this.isOptional.bind(this);
    this["~standard"] = {
      version: 1,
      vendor: "zod",
      validate: (data) => this["~validate"](data)
    };
  }
  optional() {
    return ZodOptional.create(this, this._def);
  }
  nullable() {
    return ZodNullable.create(this, this._def);
  }
  nullish() {
    return this.nullable().optional();
  }
  array() {
    return ZodArray.create(this);
  }
  promise() {
    return ZodPromise.create(this, this._def);
  }
  or(option) {
    return ZodUnion.create([this, option], this._def);
  }
  and(incoming) {
    return ZodIntersection.create(this, incoming, this._def);
  }
  transform(transform) {
    return new ZodEffects({
      ...processCreateParams(this._def),
      schema: this,
      typeName: ZodFirstPartyTypeKind.ZodEffects,
      effect: { type: "transform", transform }
    });
  }
  default(def) {
    const defaultValueFunc = typeof def === "function" ? def : () => def;
    return new ZodDefault({
      ...processCreateParams(this._def),
      innerType: this,
      defaultValue: defaultValueFunc,
      typeName: ZodFirstPartyTypeKind.ZodDefault
    });
  }
  brand() {
    return new ZodBranded({
      typeName: ZodFirstPartyTypeKind.ZodBranded,
      type: this,
      ...processCreateParams(this._def)
    });
  }
  catch(def) {
    const catchValueFunc = typeof def === "function" ? def : () => def;
    return new ZodCatch({
      ...processCreateParams(this._def),
      innerType: this,
      catchValue: catchValueFunc,
      typeName: ZodFirstPartyTypeKind.ZodCatch
    });
  }
  describe(description) {
    const This = this.constructor;
    return new This({
      ...this._def,
      description
    });
  }
  pipe(target) {
    return ZodPipeline.create(this, target);
  }
  readonly() {
    return ZodReadonly.create(this);
  }
  isOptional() {
    return this.safeParse(void 0).success;
  }
  isNullable() {
    return this.safeParse(null).success;
  }
};
__name(ZodType, "ZodType");
var cuidRegex = /^c[^\s-]{8,}$/i;
var cuid2Regex = /^[0-9a-z]+$/;
var ulidRegex = /^[0-9A-HJKMNP-TV-Z]{26}$/i;
var uuidRegex = /^[0-9a-fA-F]{8}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{12}$/i;
var nanoidRegex = /^[a-z0-9_-]{21}$/i;
var jwtRegex = /^[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\.[A-Za-z0-9-_]*$/;
var durationRegex = /^[-+]?P(?!$)(?:(?:[-+]?\d+Y)|(?:[-+]?\d+[.,]\d+Y$))?(?:(?:[-+]?\d+M)|(?:[-+]?\d+[.,]\d+M$))?(?:(?:[-+]?\d+W)|(?:[-+]?\d+[.,]\d+W$))?(?:(?:[-+]?\d+D)|(?:[-+]?\d+[.,]\d+D$))?(?:T(?=[\d+-])(?:(?:[-+]?\d+H)|(?:[-+]?\d+[.,]\d+H$))?(?:(?:[-+]?\d+M)|(?:[-+]?\d+[.,]\d+M$))?(?:[-+]?\d+(?:[.,]\d+)?S)?)??$/;
var emailRegex = /^(?!\.)(?!.*\.\.)([A-Z0-9_'+\-\.]*)[A-Z0-9_+-]@([A-Z0-9][A-Z0-9\-]*\.)+[A-Z]{2,}$/i;
var _emojiRegex = `^(\\p{Extended_Pictographic}|\\p{Emoji_Component})+$`;
var emojiRegex;
var ipv4Regex = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/;
var ipv4CidrRegex = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/(3[0-2]|[12]?[0-9])$/;
var ipv6Regex = /^(([0-9a-fA-F]{1,4}:){7,7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:)|fe80:(:[0-9a-fA-F]{0,4}){0,4}%[0-9a-zA-Z]{1,}|::(ffff(:0{1,4}){0,1}:){0,1}((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])|([0-9a-fA-F]{1,4}:){1,4}:((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9]))$/;
var ipv6CidrRegex = /^(([0-9a-fA-F]{1,4}:){7,7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:)|fe80:(:[0-9a-fA-F]{0,4}){0,4}%[0-9a-zA-Z]{1,}|::(ffff(:0{1,4}){0,1}:){0,1}((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])|([0-9a-fA-F]{1,4}:){1,4}:((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9]))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/;
var base64Regex = /^([0-9a-zA-Z+/]{4})*(([0-9a-zA-Z+/]{2}==)|([0-9a-zA-Z+/]{3}=))?$/;
var base64urlRegex = /^([0-9a-zA-Z-_]{4})*(([0-9a-zA-Z-_]{2}(==)?)|([0-9a-zA-Z-_]{3}(=)?))?$/;
var dateRegexSource = `((\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-((0[13578]|1[02])-(0[1-9]|[12]\\d|3[01])|(0[469]|11)-(0[1-9]|[12]\\d|30)|(02)-(0[1-9]|1\\d|2[0-8])))`;
var dateRegex = new RegExp(`^${dateRegexSource}$`);
function timeRegexSource(args) {
  let secondsRegexSource = `[0-5]\\d`;
  if (args.precision) {
    secondsRegexSource = `${secondsRegexSource}\\.\\d{${args.precision}}`;
  } else if (args.precision == null) {
    secondsRegexSource = `${secondsRegexSource}(\\.\\d+)?`;
  }
  const secondsQuantifier = args.precision ? "+" : "?";
  return `([01]\\d|2[0-3]):[0-5]\\d(:${secondsRegexSource})${secondsQuantifier}`;
}
__name(timeRegexSource, "timeRegexSource");
function timeRegex(args) {
  return new RegExp(`^${timeRegexSource(args)}$`);
}
__name(timeRegex, "timeRegex");
function datetimeRegex(args) {
  let regex = `${dateRegexSource}T${timeRegexSource(args)}`;
  const opts = [];
  opts.push(args.local ? `Z?` : `Z`);
  if (args.offset)
    opts.push(`([+-]\\d{2}:?\\d{2})`);
  regex = `${regex}(${opts.join("|")})`;
  return new RegExp(`^${regex}$`);
}
__name(datetimeRegex, "datetimeRegex");
function isValidIP(ip, version2) {
  if ((version2 === "v4" || !version2) && ipv4Regex.test(ip)) {
    return true;
  }
  if ((version2 === "v6" || !version2) && ipv6Regex.test(ip)) {
    return true;
  }
  return false;
}
__name(isValidIP, "isValidIP");
function isValidJWT(jwt, alg) {
  if (!jwtRegex.test(jwt))
    return false;
  try {
    const [header] = jwt.split(".");
    if (!header)
      return false;
    const base64 = header.replace(/-/g, "+").replace(/_/g, "/").padEnd(header.length + (4 - header.length % 4) % 4, "=");
    const decoded = JSON.parse(atob(base64));
    if (typeof decoded !== "object" || decoded === null)
      return false;
    if ("typ" in decoded && decoded?.typ !== "JWT")
      return false;
    if (!decoded.alg)
      return false;
    if (alg && decoded.alg !== alg)
      return false;
    return true;
  } catch {
    return false;
  }
}
__name(isValidJWT, "isValidJWT");
function isValidCidr(ip, version2) {
  if ((version2 === "v4" || !version2) && ipv4CidrRegex.test(ip)) {
    return true;
  }
  if ((version2 === "v6" || !version2) && ipv6CidrRegex.test(ip)) {
    return true;
  }
  return false;
}
__name(isValidCidr, "isValidCidr");
var ZodString = class extends ZodType {
  _parse(input) {
    if (this._def.coerce) {
      input.data = String(input.data);
    }
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.string) {
      const ctx2 = this._getOrReturnCtx(input);
      addIssueToContext(ctx2, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.string,
        received: ctx2.parsedType
      });
      return INVALID;
    }
    const status = new ParseStatus();
    let ctx = void 0;
    for (const check of this._def.checks) {
      if (check.kind === "min") {
        if (input.data.length < check.value) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_small,
            minimum: check.value,
            type: "string",
            inclusive: true,
            exact: false,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "max") {
        if (input.data.length > check.value) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_big,
            maximum: check.value,
            type: "string",
            inclusive: true,
            exact: false,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "length") {
        const tooBig = input.data.length > check.value;
        const tooSmall = input.data.length < check.value;
        if (tooBig || tooSmall) {
          ctx = this._getOrReturnCtx(input, ctx);
          if (tooBig) {
            addIssueToContext(ctx, {
              code: ZodIssueCode.too_big,
              maximum: check.value,
              type: "string",
              inclusive: true,
              exact: true,
              message: check.message
            });
          } else if (tooSmall) {
            addIssueToContext(ctx, {
              code: ZodIssueCode.too_small,
              minimum: check.value,
              type: "string",
              inclusive: true,
              exact: true,
              message: check.message
            });
          }
          status.dirty();
        }
      } else if (check.kind === "email") {
        if (!emailRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "email",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "emoji") {
        if (!emojiRegex) {
          emojiRegex = new RegExp(_emojiRegex, "u");
        }
        if (!emojiRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "emoji",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "uuid") {
        if (!uuidRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "uuid",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "nanoid") {
        if (!nanoidRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "nanoid",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "cuid") {
        if (!cuidRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "cuid",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "cuid2") {
        if (!cuid2Regex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "cuid2",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "ulid") {
        if (!ulidRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "ulid",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "url") {
        try {
          new URL(input.data);
        } catch {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "url",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "regex") {
        check.regex.lastIndex = 0;
        const testResult = check.regex.test(input.data);
        if (!testResult) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "regex",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "trim") {
        input.data = input.data.trim();
      } else if (check.kind === "includes") {
        if (!input.data.includes(check.value, check.position)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: { includes: check.value, position: check.position },
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "toLowerCase") {
        input.data = input.data.toLowerCase();
      } else if (check.kind === "toUpperCase") {
        input.data = input.data.toUpperCase();
      } else if (check.kind === "startsWith") {
        if (!input.data.startsWith(check.value)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: { startsWith: check.value },
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "endsWith") {
        if (!input.data.endsWith(check.value)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: { endsWith: check.value },
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "datetime") {
        const regex = datetimeRegex(check);
        if (!regex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: "datetime",
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "date") {
        const regex = dateRegex;
        if (!regex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: "date",
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "time") {
        const regex = timeRegex(check);
        if (!regex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: "time",
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "duration") {
        if (!durationRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "duration",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "ip") {
        if (!isValidIP(input.data, check.version)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "ip",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "jwt") {
        if (!isValidJWT(input.data, check.alg)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "jwt",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "cidr") {
        if (!isValidCidr(input.data, check.version)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "cidr",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "base64") {
        if (!base64Regex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "base64",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "base64url") {
        if (!base64urlRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "base64url",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else {
        util.assertNever(check);
      }
    }
    return { status: status.value, value: input.data };
  }
  _regex(regex, validation, message) {
    return this.refinement((data) => regex.test(data), {
      validation,
      code: ZodIssueCode.invalid_string,
      ...errorUtil.errToObj(message)
    });
  }
  _addCheck(check) {
    return new ZodString({
      ...this._def,
      checks: [...this._def.checks, check]
    });
  }
  email(message) {
    return this._addCheck({ kind: "email", ...errorUtil.errToObj(message) });
  }
  url(message) {
    return this._addCheck({ kind: "url", ...errorUtil.errToObj(message) });
  }
  emoji(message) {
    return this._addCheck({ kind: "emoji", ...errorUtil.errToObj(message) });
  }
  uuid(message) {
    return this._addCheck({ kind: "uuid", ...errorUtil.errToObj(message) });
  }
  nanoid(message) {
    return this._addCheck({ kind: "nanoid", ...errorUtil.errToObj(message) });
  }
  cuid(message) {
    return this._addCheck({ kind: "cuid", ...errorUtil.errToObj(message) });
  }
  cuid2(message) {
    return this._addCheck({ kind: "cuid2", ...errorUtil.errToObj(message) });
  }
  ulid(message) {
    return this._addCheck({ kind: "ulid", ...errorUtil.errToObj(message) });
  }
  base64(message) {
    return this._addCheck({ kind: "base64", ...errorUtil.errToObj(message) });
  }
  base64url(message) {
    return this._addCheck({
      kind: "base64url",
      ...errorUtil.errToObj(message)
    });
  }
  jwt(options) {
    return this._addCheck({ kind: "jwt", ...errorUtil.errToObj(options) });
  }
  ip(options) {
    return this._addCheck({ kind: "ip", ...errorUtil.errToObj(options) });
  }
  cidr(options) {
    return this._addCheck({ kind: "cidr", ...errorUtil.errToObj(options) });
  }
  datetime(options) {
    if (typeof options === "string") {
      return this._addCheck({
        kind: "datetime",
        precision: null,
        offset: false,
        local: false,
        message: options
      });
    }
    return this._addCheck({
      kind: "datetime",
      precision: typeof options?.precision === "undefined" ? null : options?.precision,
      offset: options?.offset ?? false,
      local: options?.local ?? false,
      ...errorUtil.errToObj(options?.message)
    });
  }
  date(message) {
    return this._addCheck({ kind: "date", message });
  }
  time(options) {
    if (typeof options === "string") {
      return this._addCheck({
        kind: "time",
        precision: null,
        message: options
      });
    }
    return this._addCheck({
      kind: "time",
      precision: typeof options?.precision === "undefined" ? null : options?.precision,
      ...errorUtil.errToObj(options?.message)
    });
  }
  duration(message) {
    return this._addCheck({ kind: "duration", ...errorUtil.errToObj(message) });
  }
  regex(regex, message) {
    return this._addCheck({
      kind: "regex",
      regex,
      ...errorUtil.errToObj(message)
    });
  }
  includes(value, options) {
    return this._addCheck({
      kind: "includes",
      value,
      position: options?.position,
      ...errorUtil.errToObj(options?.message)
    });
  }
  startsWith(value, message) {
    return this._addCheck({
      kind: "startsWith",
      value,
      ...errorUtil.errToObj(message)
    });
  }
  endsWith(value, message) {
    return this._addCheck({
      kind: "endsWith",
      value,
      ...errorUtil.errToObj(message)
    });
  }
  min(minLength, message) {
    return this._addCheck({
      kind: "min",
      value: minLength,
      ...errorUtil.errToObj(message)
    });
  }
  max(maxLength, message) {
    return this._addCheck({
      kind: "max",
      value: maxLength,
      ...errorUtil.errToObj(message)
    });
  }
  length(len, message) {
    return this._addCheck({
      kind: "length",
      value: len,
      ...errorUtil.errToObj(message)
    });
  }
  /**
   * Equivalent to `.min(1)`
   */
  nonempty(message) {
    return this.min(1, errorUtil.errToObj(message));
  }
  trim() {
    return new ZodString({
      ...this._def,
      checks: [...this._def.checks, { kind: "trim" }]
    });
  }
  toLowerCase() {
    return new ZodString({
      ...this._def,
      checks: [...this._def.checks, { kind: "toLowerCase" }]
    });
  }
  toUpperCase() {
    return new ZodString({
      ...this._def,
      checks: [...this._def.checks, { kind: "toUpperCase" }]
    });
  }
  get isDatetime() {
    return !!this._def.checks.find((ch) => ch.kind === "datetime");
  }
  get isDate() {
    return !!this._def.checks.find((ch) => ch.kind === "date");
  }
  get isTime() {
    return !!this._def.checks.find((ch) => ch.kind === "time");
  }
  get isDuration() {
    return !!this._def.checks.find((ch) => ch.kind === "duration");
  }
  get isEmail() {
    return !!this._def.checks.find((ch) => ch.kind === "email");
  }
  get isURL() {
    return !!this._def.checks.find((ch) => ch.kind === "url");
  }
  get isEmoji() {
    return !!this._def.checks.find((ch) => ch.kind === "emoji");
  }
  get isUUID() {
    return !!this._def.checks.find((ch) => ch.kind === "uuid");
  }
  get isNANOID() {
    return !!this._def.checks.find((ch) => ch.kind === "nanoid");
  }
  get isCUID() {
    return !!this._def.checks.find((ch) => ch.kind === "cuid");
  }
  get isCUID2() {
    return !!this._def.checks.find((ch) => ch.kind === "cuid2");
  }
  get isULID() {
    return !!this._def.checks.find((ch) => ch.kind === "ulid");
  }
  get isIP() {
    return !!this._def.checks.find((ch) => ch.kind === "ip");
  }
  get isCIDR() {
    return !!this._def.checks.find((ch) => ch.kind === "cidr");
  }
  get isBase64() {
    return !!this._def.checks.find((ch) => ch.kind === "base64");
  }
  get isBase64url() {
    return !!this._def.checks.find((ch) => ch.kind === "base64url");
  }
  get minLength() {
    let min = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "min") {
        if (min === null || ch.value > min)
          min = ch.value;
      }
    }
    return min;
  }
  get maxLength() {
    let max = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "max") {
        if (max === null || ch.value < max)
          max = ch.value;
      }
    }
    return max;
  }
};
__name(ZodString, "ZodString");
ZodString.create = (params) => {
  return new ZodString({
    checks: [],
    typeName: ZodFirstPartyTypeKind.ZodString,
    coerce: params?.coerce ?? false,
    ...processCreateParams(params)
  });
};
function floatSafeRemainder(val, step) {
  const valDecCount = (val.toString().split(".")[1] || "").length;
  const stepDecCount = (step.toString().split(".")[1] || "").length;
  const decCount = valDecCount > stepDecCount ? valDecCount : stepDecCount;
  const valInt = Number.parseInt(val.toFixed(decCount).replace(".", ""));
  const stepInt = Number.parseInt(step.toFixed(decCount).replace(".", ""));
  return valInt % stepInt / 10 ** decCount;
}
__name(floatSafeRemainder, "floatSafeRemainder");
var ZodNumber = class extends ZodType {
  constructor() {
    super(...arguments);
    this.min = this.gte;
    this.max = this.lte;
    this.step = this.multipleOf;
  }
  _parse(input) {
    if (this._def.coerce) {
      input.data = Number(input.data);
    }
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.number) {
      const ctx2 = this._getOrReturnCtx(input);
      addIssueToContext(ctx2, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.number,
        received: ctx2.parsedType
      });
      return INVALID;
    }
    let ctx = void 0;
    const status = new ParseStatus();
    for (const check of this._def.checks) {
      if (check.kind === "int") {
        if (!util.isInteger(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_type,
            expected: "integer",
            received: "float",
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "min") {
        const tooSmall = check.inclusive ? input.data < check.value : input.data <= check.value;
        if (tooSmall) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_small,
            minimum: check.value,
            type: "number",
            inclusive: check.inclusive,
            exact: false,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "max") {
        const tooBig = check.inclusive ? input.data > check.value : input.data >= check.value;
        if (tooBig) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_big,
            maximum: check.value,
            type: "number",
            inclusive: check.inclusive,
            exact: false,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "multipleOf") {
        if (floatSafeRemainder(input.data, check.value) !== 0) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.not_multiple_of,
            multipleOf: check.value,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "finite") {
        if (!Number.isFinite(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.not_finite,
            message: check.message
          });
          status.dirty();
        }
      } else {
        util.assertNever(check);
      }
    }
    return { status: status.value, value: input.data };
  }
  gte(value, message) {
    return this.setLimit("min", value, true, errorUtil.toString(message));
  }
  gt(value, message) {
    return this.setLimit("min", value, false, errorUtil.toString(message));
  }
  lte(value, message) {
    return this.setLimit("max", value, true, errorUtil.toString(message));
  }
  lt(value, message) {
    return this.setLimit("max", value, false, errorUtil.toString(message));
  }
  setLimit(kind, value, inclusive, message) {
    return new ZodNumber({
      ...this._def,
      checks: [
        ...this._def.checks,
        {
          kind,
          value,
          inclusive,
          message: errorUtil.toString(message)
        }
      ]
    });
  }
  _addCheck(check) {
    return new ZodNumber({
      ...this._def,
      checks: [...this._def.checks, check]
    });
  }
  int(message) {
    return this._addCheck({
      kind: "int",
      message: errorUtil.toString(message)
    });
  }
  positive(message) {
    return this._addCheck({
      kind: "min",
      value: 0,
      inclusive: false,
      message: errorUtil.toString(message)
    });
  }
  negative(message) {
    return this._addCheck({
      kind: "max",
      value: 0,
      inclusive: false,
      message: errorUtil.toString(message)
    });
  }
  nonpositive(message) {
    return this._addCheck({
      kind: "max",
      value: 0,
      inclusive: true,
      message: errorUtil.toString(message)
    });
  }
  nonnegative(message) {
    return this._addCheck({
      kind: "min",
      value: 0,
      inclusive: true,
      message: errorUtil.toString(message)
    });
  }
  multipleOf(value, message) {
    return this._addCheck({
      kind: "multipleOf",
      value,
      message: errorUtil.toString(message)
    });
  }
  finite(message) {
    return this._addCheck({
      kind: "finite",
      message: errorUtil.toString(message)
    });
  }
  safe(message) {
    return this._addCheck({
      kind: "min",
      inclusive: true,
      value: Number.MIN_SAFE_INTEGER,
      message: errorUtil.toString(message)
    })._addCheck({
      kind: "max",
      inclusive: true,
      value: Number.MAX_SAFE_INTEGER,
      message: errorUtil.toString(message)
    });
  }
  get minValue() {
    let min = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "min") {
        if (min === null || ch.value > min)
          min = ch.value;
      }
    }
    return min;
  }
  get maxValue() {
    let max = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "max") {
        if (max === null || ch.value < max)
          max = ch.value;
      }
    }
    return max;
  }
  get isInt() {
    return !!this._def.checks.find((ch) => ch.kind === "int" || ch.kind === "multipleOf" && util.isInteger(ch.value));
  }
  get isFinite() {
    let max = null;
    let min = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "finite" || ch.kind === "int" || ch.kind === "multipleOf") {
        return true;
      } else if (ch.kind === "min") {
        if (min === null || ch.value > min)
          min = ch.value;
      } else if (ch.kind === "max") {
        if (max === null || ch.value < max)
          max = ch.value;
      }
    }
    return Number.isFinite(min) && Number.isFinite(max);
  }
};
__name(ZodNumber, "ZodNumber");
ZodNumber.create = (params) => {
  return new ZodNumber({
    checks: [],
    typeName: ZodFirstPartyTypeKind.ZodNumber,
    coerce: params?.coerce || false,
    ...processCreateParams(params)
  });
};
var ZodBigInt = class extends ZodType {
  constructor() {
    super(...arguments);
    this.min = this.gte;
    this.max = this.lte;
  }
  _parse(input) {
    if (this._def.coerce) {
      try {
        input.data = BigInt(input.data);
      } catch {
        return this._getInvalidInput(input);
      }
    }
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.bigint) {
      return this._getInvalidInput(input);
    }
    let ctx = void 0;
    const status = new ParseStatus();
    for (const check of this._def.checks) {
      if (check.kind === "min") {
        const tooSmall = check.inclusive ? input.data < check.value : input.data <= check.value;
        if (tooSmall) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_small,
            type: "bigint",
            minimum: check.value,
            inclusive: check.inclusive,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "max") {
        const tooBig = check.inclusive ? input.data > check.value : input.data >= check.value;
        if (tooBig) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_big,
            type: "bigint",
            maximum: check.value,
            inclusive: check.inclusive,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "multipleOf") {
        if (input.data % check.value !== BigInt(0)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.not_multiple_of,
            multipleOf: check.value,
            message: check.message
          });
          status.dirty();
        }
      } else {
        util.assertNever(check);
      }
    }
    return { status: status.value, value: input.data };
  }
  _getInvalidInput(input) {
    const ctx = this._getOrReturnCtx(input);
    addIssueToContext(ctx, {
      code: ZodIssueCode.invalid_type,
      expected: ZodParsedType.bigint,
      received: ctx.parsedType
    });
    return INVALID;
  }
  gte(value, message) {
    return this.setLimit("min", value, true, errorUtil.toString(message));
  }
  gt(value, message) {
    return this.setLimit("min", value, false, errorUtil.toString(message));
  }
  lte(value, message) {
    return this.setLimit("max", value, true, errorUtil.toString(message));
  }
  lt(value, message) {
    return this.setLimit("max", value, false, errorUtil.toString(message));
  }
  setLimit(kind, value, inclusive, message) {
    return new ZodBigInt({
      ...this._def,
      checks: [
        ...this._def.checks,
        {
          kind,
          value,
          inclusive,
          message: errorUtil.toString(message)
        }
      ]
    });
  }
  _addCheck(check) {
    return new ZodBigInt({
      ...this._def,
      checks: [...this._def.checks, check]
    });
  }
  positive(message) {
    return this._addCheck({
      kind: "min",
      value: BigInt(0),
      inclusive: false,
      message: errorUtil.toString(message)
    });
  }
  negative(message) {
    return this._addCheck({
      kind: "max",
      value: BigInt(0),
      inclusive: false,
      message: errorUtil.toString(message)
    });
  }
  nonpositive(message) {
    return this._addCheck({
      kind: "max",
      value: BigInt(0),
      inclusive: true,
      message: errorUtil.toString(message)
    });
  }
  nonnegative(message) {
    return this._addCheck({
      kind: "min",
      value: BigInt(0),
      inclusive: true,
      message: errorUtil.toString(message)
    });
  }
  multipleOf(value, message) {
    return this._addCheck({
      kind: "multipleOf",
      value,
      message: errorUtil.toString(message)
    });
  }
  get minValue() {
    let min = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "min") {
        if (min === null || ch.value > min)
          min = ch.value;
      }
    }
    return min;
  }
  get maxValue() {
    let max = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "max") {
        if (max === null || ch.value < max)
          max = ch.value;
      }
    }
    return max;
  }
};
__name(ZodBigInt, "ZodBigInt");
ZodBigInt.create = (params) => {
  return new ZodBigInt({
    checks: [],
    typeName: ZodFirstPartyTypeKind.ZodBigInt,
    coerce: params?.coerce ?? false,
    ...processCreateParams(params)
  });
};
var ZodBoolean = class extends ZodType {
  _parse(input) {
    if (this._def.coerce) {
      input.data = Boolean(input.data);
    }
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.boolean) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.boolean,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return OK(input.data);
  }
};
__name(ZodBoolean, "ZodBoolean");
ZodBoolean.create = (params) => {
  return new ZodBoolean({
    typeName: ZodFirstPartyTypeKind.ZodBoolean,
    coerce: params?.coerce || false,
    ...processCreateParams(params)
  });
};
var ZodDate = class extends ZodType {
  _parse(input) {
    if (this._def.coerce) {
      input.data = new Date(input.data);
    }
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.date) {
      const ctx2 = this._getOrReturnCtx(input);
      addIssueToContext(ctx2, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.date,
        received: ctx2.parsedType
      });
      return INVALID;
    }
    if (Number.isNaN(input.data.getTime())) {
      const ctx2 = this._getOrReturnCtx(input);
      addIssueToContext(ctx2, {
        code: ZodIssueCode.invalid_date
      });
      return INVALID;
    }
    const status = new ParseStatus();
    let ctx = void 0;
    for (const check of this._def.checks) {
      if (check.kind === "min") {
        if (input.data.getTime() < check.value) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_small,
            message: check.message,
            inclusive: true,
            exact: false,
            minimum: check.value,
            type: "date"
          });
          status.dirty();
        }
      } else if (check.kind === "max") {
        if (input.data.getTime() > check.value) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_big,
            message: check.message,
            inclusive: true,
            exact: false,
            maximum: check.value,
            type: "date"
          });
          status.dirty();
        }
      } else {
        util.assertNever(check);
      }
    }
    return {
      status: status.value,
      value: new Date(input.data.getTime())
    };
  }
  _addCheck(check) {
    return new ZodDate({
      ...this._def,
      checks: [...this._def.checks, check]
    });
  }
  min(minDate, message) {
    return this._addCheck({
      kind: "min",
      value: minDate.getTime(),
      message: errorUtil.toString(message)
    });
  }
  max(maxDate, message) {
    return this._addCheck({
      kind: "max",
      value: maxDate.getTime(),
      message: errorUtil.toString(message)
    });
  }
  get minDate() {
    let min = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "min") {
        if (min === null || ch.value > min)
          min = ch.value;
      }
    }
    return min != null ? new Date(min) : null;
  }
  get maxDate() {
    let max = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "max") {
        if (max === null || ch.value < max)
          max = ch.value;
      }
    }
    return max != null ? new Date(max) : null;
  }
};
__name(ZodDate, "ZodDate");
ZodDate.create = (params) => {
  return new ZodDate({
    checks: [],
    coerce: params?.coerce || false,
    typeName: ZodFirstPartyTypeKind.ZodDate,
    ...processCreateParams(params)
  });
};
var ZodSymbol = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.symbol) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.symbol,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return OK(input.data);
  }
};
__name(ZodSymbol, "ZodSymbol");
ZodSymbol.create = (params) => {
  return new ZodSymbol({
    typeName: ZodFirstPartyTypeKind.ZodSymbol,
    ...processCreateParams(params)
  });
};
var ZodUndefined = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.undefined) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.undefined,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return OK(input.data);
  }
};
__name(ZodUndefined, "ZodUndefined");
ZodUndefined.create = (params) => {
  return new ZodUndefined({
    typeName: ZodFirstPartyTypeKind.ZodUndefined,
    ...processCreateParams(params)
  });
};
var ZodNull = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.null) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.null,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return OK(input.data);
  }
};
__name(ZodNull, "ZodNull");
ZodNull.create = (params) => {
  return new ZodNull({
    typeName: ZodFirstPartyTypeKind.ZodNull,
    ...processCreateParams(params)
  });
};
var ZodAny = class extends ZodType {
  constructor() {
    super(...arguments);
    this._any = true;
  }
  _parse(input) {
    return OK(input.data);
  }
};
__name(ZodAny, "ZodAny");
ZodAny.create = (params) => {
  return new ZodAny({
    typeName: ZodFirstPartyTypeKind.ZodAny,
    ...processCreateParams(params)
  });
};
var ZodUnknown = class extends ZodType {
  constructor() {
    super(...arguments);
    this._unknown = true;
  }
  _parse(input) {
    return OK(input.data);
  }
};
__name(ZodUnknown, "ZodUnknown");
ZodUnknown.create = (params) => {
  return new ZodUnknown({
    typeName: ZodFirstPartyTypeKind.ZodUnknown,
    ...processCreateParams(params)
  });
};
var ZodNever = class extends ZodType {
  _parse(input) {
    const ctx = this._getOrReturnCtx(input);
    addIssueToContext(ctx, {
      code: ZodIssueCode.invalid_type,
      expected: ZodParsedType.never,
      received: ctx.parsedType
    });
    return INVALID;
  }
};
__name(ZodNever, "ZodNever");
ZodNever.create = (params) => {
  return new ZodNever({
    typeName: ZodFirstPartyTypeKind.ZodNever,
    ...processCreateParams(params)
  });
};
var ZodVoid = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.undefined) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.void,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return OK(input.data);
  }
};
__name(ZodVoid, "ZodVoid");
ZodVoid.create = (params) => {
  return new ZodVoid({
    typeName: ZodFirstPartyTypeKind.ZodVoid,
    ...processCreateParams(params)
  });
};
var ZodArray = class extends ZodType {
  _parse(input) {
    const { ctx, status } = this._processInputParams(input);
    const def = this._def;
    if (ctx.parsedType !== ZodParsedType.array) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.array,
        received: ctx.parsedType
      });
      return INVALID;
    }
    if (def.exactLength !== null) {
      const tooBig = ctx.data.length > def.exactLength.value;
      const tooSmall = ctx.data.length < def.exactLength.value;
      if (tooBig || tooSmall) {
        addIssueToContext(ctx, {
          code: tooBig ? ZodIssueCode.too_big : ZodIssueCode.too_small,
          minimum: tooSmall ? def.exactLength.value : void 0,
          maximum: tooBig ? def.exactLength.value : void 0,
          type: "array",
          inclusive: true,
          exact: true,
          message: def.exactLength.message
        });
        status.dirty();
      }
    }
    if (def.minLength !== null) {
      if (ctx.data.length < def.minLength.value) {
        addIssueToContext(ctx, {
          code: ZodIssueCode.too_small,
          minimum: def.minLength.value,
          type: "array",
          inclusive: true,
          exact: false,
          message: def.minLength.message
        });
        status.dirty();
      }
    }
    if (def.maxLength !== null) {
      if (ctx.data.length > def.maxLength.value) {
        addIssueToContext(ctx, {
          code: ZodIssueCode.too_big,
          maximum: def.maxLength.value,
          type: "array",
          inclusive: true,
          exact: false,
          message: def.maxLength.message
        });
        status.dirty();
      }
    }
    if (ctx.common.async) {
      return Promise.all([...ctx.data].map((item, i) => {
        return def.type._parseAsync(new ParseInputLazyPath(ctx, item, ctx.path, i));
      })).then((result2) => {
        return ParseStatus.mergeArray(status, result2);
      });
    }
    const result = [...ctx.data].map((item, i) => {
      return def.type._parseSync(new ParseInputLazyPath(ctx, item, ctx.path, i));
    });
    return ParseStatus.mergeArray(status, result);
  }
  get element() {
    return this._def.type;
  }
  min(minLength, message) {
    return new ZodArray({
      ...this._def,
      minLength: { value: minLength, message: errorUtil.toString(message) }
    });
  }
  max(maxLength, message) {
    return new ZodArray({
      ...this._def,
      maxLength: { value: maxLength, message: errorUtil.toString(message) }
    });
  }
  length(len, message) {
    return new ZodArray({
      ...this._def,
      exactLength: { value: len, message: errorUtil.toString(message) }
    });
  }
  nonempty(message) {
    return this.min(1, message);
  }
};
__name(ZodArray, "ZodArray");
ZodArray.create = (schema, params) => {
  return new ZodArray({
    type: schema,
    minLength: null,
    maxLength: null,
    exactLength: null,
    typeName: ZodFirstPartyTypeKind.ZodArray,
    ...processCreateParams(params)
  });
};
function deepPartialify(schema) {
  if (schema instanceof ZodObject) {
    const newShape = {};
    for (const key in schema.shape) {
      const fieldSchema = schema.shape[key];
      newShape[key] = ZodOptional.create(deepPartialify(fieldSchema));
    }
    return new ZodObject({
      ...schema._def,
      shape: () => newShape
    });
  } else if (schema instanceof ZodArray) {
    return new ZodArray({
      ...schema._def,
      type: deepPartialify(schema.element)
    });
  } else if (schema instanceof ZodOptional) {
    return ZodOptional.create(deepPartialify(schema.unwrap()));
  } else if (schema instanceof ZodNullable) {
    return ZodNullable.create(deepPartialify(schema.unwrap()));
  } else if (schema instanceof ZodTuple) {
    return ZodTuple.create(schema.items.map((item) => deepPartialify(item)));
  } else {
    return schema;
  }
}
__name(deepPartialify, "deepPartialify");
var ZodObject = class extends ZodType {
  constructor() {
    super(...arguments);
    this._cached = null;
    this.nonstrict = this.passthrough;
    this.augment = this.extend;
  }
  _getCached() {
    if (this._cached !== null)
      return this._cached;
    const shape = this._def.shape();
    const keys = util.objectKeys(shape);
    this._cached = { shape, keys };
    return this._cached;
  }
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.object) {
      const ctx2 = this._getOrReturnCtx(input);
      addIssueToContext(ctx2, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.object,
        received: ctx2.parsedType
      });
      return INVALID;
    }
    const { status, ctx } = this._processInputParams(input);
    const { shape, keys: shapeKeys } = this._getCached();
    const extraKeys = [];
    if (!(this._def.catchall instanceof ZodNever && this._def.unknownKeys === "strip")) {
      for (const key in ctx.data) {
        if (!shapeKeys.includes(key)) {
          extraKeys.push(key);
        }
      }
    }
    const pairs = [];
    for (const key of shapeKeys) {
      const keyValidator = shape[key];
      const value = ctx.data[key];
      pairs.push({
        key: { status: "valid", value: key },
        value: keyValidator._parse(new ParseInputLazyPath(ctx, value, ctx.path, key)),
        alwaysSet: key in ctx.data
      });
    }
    if (this._def.catchall instanceof ZodNever) {
      const unknownKeys = this._def.unknownKeys;
      if (unknownKeys === "passthrough") {
        for (const key of extraKeys) {
          pairs.push({
            key: { status: "valid", value: key },
            value: { status: "valid", value: ctx.data[key] }
          });
        }
      } else if (unknownKeys === "strict") {
        if (extraKeys.length > 0) {
          addIssueToContext(ctx, {
            code: ZodIssueCode.unrecognized_keys,
            keys: extraKeys
          });
          status.dirty();
        }
      } else if (unknownKeys === "strip") {
      } else {
        throw new Error(`Internal ZodObject error: invalid unknownKeys value.`);
      }
    } else {
      const catchall = this._def.catchall;
      for (const key of extraKeys) {
        const value = ctx.data[key];
        pairs.push({
          key: { status: "valid", value: key },
          value: catchall._parse(
            new ParseInputLazyPath(ctx, value, ctx.path, key)
            //, ctx.child(key), value, getParsedType(value)
          ),
          alwaysSet: key in ctx.data
        });
      }
    }
    if (ctx.common.async) {
      return Promise.resolve().then(async () => {
        const syncPairs = [];
        for (const pair of pairs) {
          const key = await pair.key;
          const value = await pair.value;
          syncPairs.push({
            key,
            value,
            alwaysSet: pair.alwaysSet
          });
        }
        return syncPairs;
      }).then((syncPairs) => {
        return ParseStatus.mergeObjectSync(status, syncPairs);
      });
    } else {
      return ParseStatus.mergeObjectSync(status, pairs);
    }
  }
  get shape() {
    return this._def.shape();
  }
  strict(message) {
    errorUtil.errToObj;
    return new ZodObject({
      ...this._def,
      unknownKeys: "strict",
      ...message !== void 0 ? {
        errorMap: (issue, ctx) => {
          const defaultError = this._def.errorMap?.(issue, ctx).message ?? ctx.defaultError;
          if (issue.code === "unrecognized_keys")
            return {
              message: errorUtil.errToObj(message).message ?? defaultError
            };
          return {
            message: defaultError
          };
        }
      } : {}
    });
  }
  strip() {
    return new ZodObject({
      ...this._def,
      unknownKeys: "strip"
    });
  }
  passthrough() {
    return new ZodObject({
      ...this._def,
      unknownKeys: "passthrough"
    });
  }
  // const AugmentFactory =
  //   <Def extends ZodObjectDef>(def: Def) =>
  //   <Augmentation extends ZodRawShape>(
  //     augmentation: Augmentation
  //   ): ZodObject<
  //     extendShape<ReturnType<Def["shape"]>, Augmentation>,
  //     Def["unknownKeys"],
  //     Def["catchall"]
  //   > => {
  //     return new ZodObject({
  //       ...def,
  //       shape: () => ({
  //         ...def.shape(),
  //         ...augmentation,
  //       }),
  //     }) as any;
  //   };
  extend(augmentation) {
    return new ZodObject({
      ...this._def,
      shape: () => ({
        ...this._def.shape(),
        ...augmentation
      })
    });
  }
  /**
   * Prior to zod@1.0.12 there was a bug in the
   * inferred type of merged objects. Please
   * upgrade if you are experiencing issues.
   */
  merge(merging) {
    const merged = new ZodObject({
      unknownKeys: merging._def.unknownKeys,
      catchall: merging._def.catchall,
      shape: () => ({
        ...this._def.shape(),
        ...merging._def.shape()
      }),
      typeName: ZodFirstPartyTypeKind.ZodObject
    });
    return merged;
  }
  // merge<
  //   Incoming extends AnyZodObject,
  //   Augmentation extends Incoming["shape"],
  //   NewOutput extends {
  //     [k in keyof Augmentation | keyof Output]: k extends keyof Augmentation
  //       ? Augmentation[k]["_output"]
  //       : k extends keyof Output
  //       ? Output[k]
  //       : never;
  //   },
  //   NewInput extends {
  //     [k in keyof Augmentation | keyof Input]: k extends keyof Augmentation
  //       ? Augmentation[k]["_input"]
  //       : k extends keyof Input
  //       ? Input[k]
  //       : never;
  //   }
  // >(
  //   merging: Incoming
  // ): ZodObject<
  //   extendShape<T, ReturnType<Incoming["_def"]["shape"]>>,
  //   Incoming["_def"]["unknownKeys"],
  //   Incoming["_def"]["catchall"],
  //   NewOutput,
  //   NewInput
  // > {
  //   const merged: any = new ZodObject({
  //     unknownKeys: merging._def.unknownKeys,
  //     catchall: merging._def.catchall,
  //     shape: () =>
  //       objectUtil.mergeShapes(this._def.shape(), merging._def.shape()),
  //     typeName: ZodFirstPartyTypeKind.ZodObject,
  //   }) as any;
  //   return merged;
  // }
  setKey(key, schema) {
    return this.augment({ [key]: schema });
  }
  // merge<Incoming extends AnyZodObject>(
  //   merging: Incoming
  // ): //ZodObject<T & Incoming["_shape"], UnknownKeys, Catchall> = (merging) => {
  // ZodObject<
  //   extendShape<T, ReturnType<Incoming["_def"]["shape"]>>,
  //   Incoming["_def"]["unknownKeys"],
  //   Incoming["_def"]["catchall"]
  // > {
  //   // const mergedShape = objectUtil.mergeShapes(
  //   //   this._def.shape(),
  //   //   merging._def.shape()
  //   // );
  //   const merged: any = new ZodObject({
  //     unknownKeys: merging._def.unknownKeys,
  //     catchall: merging._def.catchall,
  //     shape: () =>
  //       objectUtil.mergeShapes(this._def.shape(), merging._def.shape()),
  //     typeName: ZodFirstPartyTypeKind.ZodObject,
  //   }) as any;
  //   return merged;
  // }
  catchall(index) {
    return new ZodObject({
      ...this._def,
      catchall: index
    });
  }
  pick(mask) {
    const shape = {};
    for (const key of util.objectKeys(mask)) {
      if (mask[key] && this.shape[key]) {
        shape[key] = this.shape[key];
      }
    }
    return new ZodObject({
      ...this._def,
      shape: () => shape
    });
  }
  omit(mask) {
    const shape = {};
    for (const key of util.objectKeys(this.shape)) {
      if (!mask[key]) {
        shape[key] = this.shape[key];
      }
    }
    return new ZodObject({
      ...this._def,
      shape: () => shape
    });
  }
  /**
   * @deprecated
   */
  deepPartial() {
    return deepPartialify(this);
  }
  partial(mask) {
    const newShape = {};
    for (const key of util.objectKeys(this.shape)) {
      const fieldSchema = this.shape[key];
      if (mask && !mask[key]) {
        newShape[key] = fieldSchema;
      } else {
        newShape[key] = fieldSchema.optional();
      }
    }
    return new ZodObject({
      ...this._def,
      shape: () => newShape
    });
  }
  required(mask) {
    const newShape = {};
    for (const key of util.objectKeys(this.shape)) {
      if (mask && !mask[key]) {
        newShape[key] = this.shape[key];
      } else {
        const fieldSchema = this.shape[key];
        let newField = fieldSchema;
        while (newField instanceof ZodOptional) {
          newField = newField._def.innerType;
        }
        newShape[key] = newField;
      }
    }
    return new ZodObject({
      ...this._def,
      shape: () => newShape
    });
  }
  keyof() {
    return createZodEnum(util.objectKeys(this.shape));
  }
};
__name(ZodObject, "ZodObject");
ZodObject.create = (shape, params) => {
  return new ZodObject({
    shape: () => shape,
    unknownKeys: "strip",
    catchall: ZodNever.create(),
    typeName: ZodFirstPartyTypeKind.ZodObject,
    ...processCreateParams(params)
  });
};
ZodObject.strictCreate = (shape, params) => {
  return new ZodObject({
    shape: () => shape,
    unknownKeys: "strict",
    catchall: ZodNever.create(),
    typeName: ZodFirstPartyTypeKind.ZodObject,
    ...processCreateParams(params)
  });
};
ZodObject.lazycreate = (shape, params) => {
  return new ZodObject({
    shape,
    unknownKeys: "strip",
    catchall: ZodNever.create(),
    typeName: ZodFirstPartyTypeKind.ZodObject,
    ...processCreateParams(params)
  });
};
var ZodUnion = class extends ZodType {
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    const options = this._def.options;
    function handleResults(results) {
      for (const result of results) {
        if (result.result.status === "valid") {
          return result.result;
        }
      }
      for (const result of results) {
        if (result.result.status === "dirty") {
          ctx.common.issues.push(...result.ctx.common.issues);
          return result.result;
        }
      }
      const unionErrors = results.map((result) => new ZodError(result.ctx.common.issues));
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_union,
        unionErrors
      });
      return INVALID;
    }
    __name(handleResults, "handleResults");
    if (ctx.common.async) {
      return Promise.all(options.map(async (option) => {
        const childCtx = {
          ...ctx,
          common: {
            ...ctx.common,
            issues: []
          },
          parent: null
        };
        return {
          result: await option._parseAsync({
            data: ctx.data,
            path: ctx.path,
            parent: childCtx
          }),
          ctx: childCtx
        };
      })).then(handleResults);
    } else {
      let dirty = void 0;
      const issues = [];
      for (const option of options) {
        const childCtx = {
          ...ctx,
          common: {
            ...ctx.common,
            issues: []
          },
          parent: null
        };
        const result = option._parseSync({
          data: ctx.data,
          path: ctx.path,
          parent: childCtx
        });
        if (result.status === "valid") {
          return result;
        } else if (result.status === "dirty" && !dirty) {
          dirty = { result, ctx: childCtx };
        }
        if (childCtx.common.issues.length) {
          issues.push(childCtx.common.issues);
        }
      }
      if (dirty) {
        ctx.common.issues.push(...dirty.ctx.common.issues);
        return dirty.result;
      }
      const unionErrors = issues.map((issues2) => new ZodError(issues2));
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_union,
        unionErrors
      });
      return INVALID;
    }
  }
  get options() {
    return this._def.options;
  }
};
__name(ZodUnion, "ZodUnion");
ZodUnion.create = (types, params) => {
  return new ZodUnion({
    options: types,
    typeName: ZodFirstPartyTypeKind.ZodUnion,
    ...processCreateParams(params)
  });
};
var getDiscriminator = /* @__PURE__ */ __name((type) => {
  if (type instanceof ZodLazy) {
    return getDiscriminator(type.schema);
  } else if (type instanceof ZodEffects) {
    return getDiscriminator(type.innerType());
  } else if (type instanceof ZodLiteral) {
    return [type.value];
  } else if (type instanceof ZodEnum) {
    return type.options;
  } else if (type instanceof ZodNativeEnum) {
    return util.objectValues(type.enum);
  } else if (type instanceof ZodDefault) {
    return getDiscriminator(type._def.innerType);
  } else if (type instanceof ZodUndefined) {
    return [void 0];
  } else if (type instanceof ZodNull) {
    return [null];
  } else if (type instanceof ZodOptional) {
    return [void 0, ...getDiscriminator(type.unwrap())];
  } else if (type instanceof ZodNullable) {
    return [null, ...getDiscriminator(type.unwrap())];
  } else if (type instanceof ZodBranded) {
    return getDiscriminator(type.unwrap());
  } else if (type instanceof ZodReadonly) {
    return getDiscriminator(type.unwrap());
  } else if (type instanceof ZodCatch) {
    return getDiscriminator(type._def.innerType);
  } else {
    return [];
  }
}, "getDiscriminator");
var ZodDiscriminatedUnion = class extends ZodType {
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.object) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.object,
        received: ctx.parsedType
      });
      return INVALID;
    }
    const discriminator = this.discriminator;
    const discriminatorValue = ctx.data[discriminator];
    const option = this.optionsMap.get(discriminatorValue);
    if (!option) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_union_discriminator,
        options: Array.from(this.optionsMap.keys()),
        path: [discriminator]
      });
      return INVALID;
    }
    if (ctx.common.async) {
      return option._parseAsync({
        data: ctx.data,
        path: ctx.path,
        parent: ctx
      });
    } else {
      return option._parseSync({
        data: ctx.data,
        path: ctx.path,
        parent: ctx
      });
    }
  }
  get discriminator() {
    return this._def.discriminator;
  }
  get options() {
    return this._def.options;
  }
  get optionsMap() {
    return this._def.optionsMap;
  }
  /**
   * The constructor of the discriminated union schema. Its behaviour is very similar to that of the normal z.union() constructor.
   * However, it only allows a union of objects, all of which need to share a discriminator property. This property must
   * have a different value for each object in the union.
   * @param discriminator the name of the discriminator property
   * @param types an array of object schemas
   * @param params
   */
  static create(discriminator, options, params) {
    const optionsMap = /* @__PURE__ */ new Map();
    for (const type of options) {
      const discriminatorValues = getDiscriminator(type.shape[discriminator]);
      if (!discriminatorValues.length) {
        throw new Error(`A discriminator value for key \`${discriminator}\` could not be extracted from all schema options`);
      }
      for (const value of discriminatorValues) {
        if (optionsMap.has(value)) {
          throw new Error(`Discriminator property ${String(discriminator)} has duplicate value ${String(value)}`);
        }
        optionsMap.set(value, type);
      }
    }
    return new ZodDiscriminatedUnion({
      typeName: ZodFirstPartyTypeKind.ZodDiscriminatedUnion,
      discriminator,
      options,
      optionsMap,
      ...processCreateParams(params)
    });
  }
};
__name(ZodDiscriminatedUnion, "ZodDiscriminatedUnion");
function mergeValues(a, b) {
  const aType = getParsedType(a);
  const bType = getParsedType(b);
  if (a === b) {
    return { valid: true, data: a };
  } else if (aType === ZodParsedType.object && bType === ZodParsedType.object) {
    const bKeys = util.objectKeys(b);
    const sharedKeys = util.objectKeys(a).filter((key) => bKeys.indexOf(key) !== -1);
    const newObj = { ...a, ...b };
    for (const key of sharedKeys) {
      const sharedValue = mergeValues(a[key], b[key]);
      if (!sharedValue.valid) {
        return { valid: false };
      }
      newObj[key] = sharedValue.data;
    }
    return { valid: true, data: newObj };
  } else if (aType === ZodParsedType.array && bType === ZodParsedType.array) {
    if (a.length !== b.length) {
      return { valid: false };
    }
    const newArray = [];
    for (let index = 0; index < a.length; index++) {
      const itemA = a[index];
      const itemB = b[index];
      const sharedValue = mergeValues(itemA, itemB);
      if (!sharedValue.valid) {
        return { valid: false };
      }
      newArray.push(sharedValue.data);
    }
    return { valid: true, data: newArray };
  } else if (aType === ZodParsedType.date && bType === ZodParsedType.date && +a === +b) {
    return { valid: true, data: a };
  } else {
    return { valid: false };
  }
}
__name(mergeValues, "mergeValues");
var ZodIntersection = class extends ZodType {
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    const handleParsed = /* @__PURE__ */ __name((parsedLeft, parsedRight) => {
      if (isAborted(parsedLeft) || isAborted(parsedRight)) {
        return INVALID;
      }
      const merged = mergeValues(parsedLeft.value, parsedRight.value);
      if (!merged.valid) {
        addIssueToContext(ctx, {
          code: ZodIssueCode.invalid_intersection_types
        });
        return INVALID;
      }
      if (isDirty(parsedLeft) || isDirty(parsedRight)) {
        status.dirty();
      }
      return { status: status.value, value: merged.data };
    }, "handleParsed");
    if (ctx.common.async) {
      return Promise.all([
        this._def.left._parseAsync({
          data: ctx.data,
          path: ctx.path,
          parent: ctx
        }),
        this._def.right._parseAsync({
          data: ctx.data,
          path: ctx.path,
          parent: ctx
        })
      ]).then(([left, right]) => handleParsed(left, right));
    } else {
      return handleParsed(this._def.left._parseSync({
        data: ctx.data,
        path: ctx.path,
        parent: ctx
      }), this._def.right._parseSync({
        data: ctx.data,
        path: ctx.path,
        parent: ctx
      }));
    }
  }
};
__name(ZodIntersection, "ZodIntersection");
ZodIntersection.create = (left, right, params) => {
  return new ZodIntersection({
    left,
    right,
    typeName: ZodFirstPartyTypeKind.ZodIntersection,
    ...processCreateParams(params)
  });
};
var ZodTuple = class extends ZodType {
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.array) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.array,
        received: ctx.parsedType
      });
      return INVALID;
    }
    if (ctx.data.length < this._def.items.length) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.too_small,
        minimum: this._def.items.length,
        inclusive: true,
        exact: false,
        type: "array"
      });
      return INVALID;
    }
    const rest = this._def.rest;
    if (!rest && ctx.data.length > this._def.items.length) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.too_big,
        maximum: this._def.items.length,
        inclusive: true,
        exact: false,
        type: "array"
      });
      status.dirty();
    }
    const items = [...ctx.data].map((item, itemIndex) => {
      const schema = this._def.items[itemIndex] || this._def.rest;
      if (!schema)
        return null;
      return schema._parse(new ParseInputLazyPath(ctx, item, ctx.path, itemIndex));
    }).filter((x) => !!x);
    if (ctx.common.async) {
      return Promise.all(items).then((results) => {
        return ParseStatus.mergeArray(status, results);
      });
    } else {
      return ParseStatus.mergeArray(status, items);
    }
  }
  get items() {
    return this._def.items;
  }
  rest(rest) {
    return new ZodTuple({
      ...this._def,
      rest
    });
  }
};
__name(ZodTuple, "ZodTuple");
ZodTuple.create = (schemas, params) => {
  if (!Array.isArray(schemas)) {
    throw new Error("You must pass an array of schemas to z.tuple([ ... ])");
  }
  return new ZodTuple({
    items: schemas,
    typeName: ZodFirstPartyTypeKind.ZodTuple,
    rest: null,
    ...processCreateParams(params)
  });
};
var ZodRecord = class extends ZodType {
  get keySchema() {
    return this._def.keyType;
  }
  get valueSchema() {
    return this._def.valueType;
  }
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.object) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.object,
        received: ctx.parsedType
      });
      return INVALID;
    }
    const pairs = [];
    const keyType = this._def.keyType;
    const valueType = this._def.valueType;
    for (const key in ctx.data) {
      pairs.push({
        key: keyType._parse(new ParseInputLazyPath(ctx, key, ctx.path, key)),
        value: valueType._parse(new ParseInputLazyPath(ctx, ctx.data[key], ctx.path, key)),
        alwaysSet: key in ctx.data
      });
    }
    if (ctx.common.async) {
      return ParseStatus.mergeObjectAsync(status, pairs);
    } else {
      return ParseStatus.mergeObjectSync(status, pairs);
    }
  }
  get element() {
    return this._def.valueType;
  }
  static create(first, second, third) {
    if (second instanceof ZodType) {
      return new ZodRecord({
        keyType: first,
        valueType: second,
        typeName: ZodFirstPartyTypeKind.ZodRecord,
        ...processCreateParams(third)
      });
    }
    return new ZodRecord({
      keyType: ZodString.create(),
      valueType: first,
      typeName: ZodFirstPartyTypeKind.ZodRecord,
      ...processCreateParams(second)
    });
  }
};
__name(ZodRecord, "ZodRecord");
var ZodMap = class extends ZodType {
  get keySchema() {
    return this._def.keyType;
  }
  get valueSchema() {
    return this._def.valueType;
  }
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.map) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.map,
        received: ctx.parsedType
      });
      return INVALID;
    }
    const keyType = this._def.keyType;
    const valueType = this._def.valueType;
    const pairs = [...ctx.data.entries()].map(([key, value], index) => {
      return {
        key: keyType._parse(new ParseInputLazyPath(ctx, key, ctx.path, [index, "key"])),
        value: valueType._parse(new ParseInputLazyPath(ctx, value, ctx.path, [index, "value"]))
      };
    });
    if (ctx.common.async) {
      const finalMap = /* @__PURE__ */ new Map();
      return Promise.resolve().then(async () => {
        for (const pair of pairs) {
          const key = await pair.key;
          const value = await pair.value;
          if (key.status === "aborted" || value.status === "aborted") {
            return INVALID;
          }
          if (key.status === "dirty" || value.status === "dirty") {
            status.dirty();
          }
          finalMap.set(key.value, value.value);
        }
        return { status: status.value, value: finalMap };
      });
    } else {
      const finalMap = /* @__PURE__ */ new Map();
      for (const pair of pairs) {
        const key = pair.key;
        const value = pair.value;
        if (key.status === "aborted" || value.status === "aborted") {
          return INVALID;
        }
        if (key.status === "dirty" || value.status === "dirty") {
          status.dirty();
        }
        finalMap.set(key.value, value.value);
      }
      return { status: status.value, value: finalMap };
    }
  }
};
__name(ZodMap, "ZodMap");
ZodMap.create = (keyType, valueType, params) => {
  return new ZodMap({
    valueType,
    keyType,
    typeName: ZodFirstPartyTypeKind.ZodMap,
    ...processCreateParams(params)
  });
};
var ZodSet = class extends ZodType {
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.set) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.set,
        received: ctx.parsedType
      });
      return INVALID;
    }
    const def = this._def;
    if (def.minSize !== null) {
      if (ctx.data.size < def.minSize.value) {
        addIssueToContext(ctx, {
          code: ZodIssueCode.too_small,
          minimum: def.minSize.value,
          type: "set",
          inclusive: true,
          exact: false,
          message: def.minSize.message
        });
        status.dirty();
      }
    }
    if (def.maxSize !== null) {
      if (ctx.data.size > def.maxSize.value) {
        addIssueToContext(ctx, {
          code: ZodIssueCode.too_big,
          maximum: def.maxSize.value,
          type: "set",
          inclusive: true,
          exact: false,
          message: def.maxSize.message
        });
        status.dirty();
      }
    }
    const valueType = this._def.valueType;
    function finalizeSet(elements2) {
      const parsedSet = /* @__PURE__ */ new Set();
      for (const element of elements2) {
        if (element.status === "aborted")
          return INVALID;
        if (element.status === "dirty")
          status.dirty();
        parsedSet.add(element.value);
      }
      return { status: status.value, value: parsedSet };
    }
    __name(finalizeSet, "finalizeSet");
    const elements = [...ctx.data.values()].map((item, i) => valueType._parse(new ParseInputLazyPath(ctx, item, ctx.path, i)));
    if (ctx.common.async) {
      return Promise.all(elements).then((elements2) => finalizeSet(elements2));
    } else {
      return finalizeSet(elements);
    }
  }
  min(minSize, message) {
    return new ZodSet({
      ...this._def,
      minSize: { value: minSize, message: errorUtil.toString(message) }
    });
  }
  max(maxSize, message) {
    return new ZodSet({
      ...this._def,
      maxSize: { value: maxSize, message: errorUtil.toString(message) }
    });
  }
  size(size, message) {
    return this.min(size, message).max(size, message);
  }
  nonempty(message) {
    return this.min(1, message);
  }
};
__name(ZodSet, "ZodSet");
ZodSet.create = (valueType, params) => {
  return new ZodSet({
    valueType,
    minSize: null,
    maxSize: null,
    typeName: ZodFirstPartyTypeKind.ZodSet,
    ...processCreateParams(params)
  });
};
var ZodFunction = class extends ZodType {
  constructor() {
    super(...arguments);
    this.validate = this.implement;
  }
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.function) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.function,
        received: ctx.parsedType
      });
      return INVALID;
    }
    function makeArgsIssue(args, error3) {
      return makeIssue({
        data: args,
        path: ctx.path,
        errorMaps: [ctx.common.contextualErrorMap, ctx.schemaErrorMap, getErrorMap(), en_default].filter((x) => !!x),
        issueData: {
          code: ZodIssueCode.invalid_arguments,
          argumentsError: error3
        }
      });
    }
    __name(makeArgsIssue, "makeArgsIssue");
    function makeReturnsIssue(returns, error3) {
      return makeIssue({
        data: returns,
        path: ctx.path,
        errorMaps: [ctx.common.contextualErrorMap, ctx.schemaErrorMap, getErrorMap(), en_default].filter((x) => !!x),
        issueData: {
          code: ZodIssueCode.invalid_return_type,
          returnTypeError: error3
        }
      });
    }
    __name(makeReturnsIssue, "makeReturnsIssue");
    const params = { errorMap: ctx.common.contextualErrorMap };
    const fn = ctx.data;
    if (this._def.returns instanceof ZodPromise) {
      const me = this;
      return OK(async function(...args) {
        const error3 = new ZodError([]);
        const parsedArgs = await me._def.args.parseAsync(args, params).catch((e) => {
          error3.addIssue(makeArgsIssue(args, e));
          throw error3;
        });
        const result = await Reflect.apply(fn, this, parsedArgs);
        const parsedReturns = await me._def.returns._def.type.parseAsync(result, params).catch((e) => {
          error3.addIssue(makeReturnsIssue(result, e));
          throw error3;
        });
        return parsedReturns;
      });
    } else {
      const me = this;
      return OK(function(...args) {
        const parsedArgs = me._def.args.safeParse(args, params);
        if (!parsedArgs.success) {
          throw new ZodError([makeArgsIssue(args, parsedArgs.error)]);
        }
        const result = Reflect.apply(fn, this, parsedArgs.data);
        const parsedReturns = me._def.returns.safeParse(result, params);
        if (!parsedReturns.success) {
          throw new ZodError([makeReturnsIssue(result, parsedReturns.error)]);
        }
        return parsedReturns.data;
      });
    }
  }
  parameters() {
    return this._def.args;
  }
  returnType() {
    return this._def.returns;
  }
  args(...items) {
    return new ZodFunction({
      ...this._def,
      args: ZodTuple.create(items).rest(ZodUnknown.create())
    });
  }
  returns(returnType) {
    return new ZodFunction({
      ...this._def,
      returns: returnType
    });
  }
  implement(func) {
    const validatedFunc = this.parse(func);
    return validatedFunc;
  }
  strictImplement(func) {
    const validatedFunc = this.parse(func);
    return validatedFunc;
  }
  static create(args, returns, params) {
    return new ZodFunction({
      args: args ? args : ZodTuple.create([]).rest(ZodUnknown.create()),
      returns: returns || ZodUnknown.create(),
      typeName: ZodFirstPartyTypeKind.ZodFunction,
      ...processCreateParams(params)
    });
  }
};
__name(ZodFunction, "ZodFunction");
var ZodLazy = class extends ZodType {
  get schema() {
    return this._def.getter();
  }
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    const lazySchema = this._def.getter();
    return lazySchema._parse({ data: ctx.data, path: ctx.path, parent: ctx });
  }
};
__name(ZodLazy, "ZodLazy");
ZodLazy.create = (getter, params) => {
  return new ZodLazy({
    getter,
    typeName: ZodFirstPartyTypeKind.ZodLazy,
    ...processCreateParams(params)
  });
};
var ZodLiteral = class extends ZodType {
  _parse(input) {
    if (input.data !== this._def.value) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        received: ctx.data,
        code: ZodIssueCode.invalid_literal,
        expected: this._def.value
      });
      return INVALID;
    }
    return { status: "valid", value: input.data };
  }
  get value() {
    return this._def.value;
  }
};
__name(ZodLiteral, "ZodLiteral");
ZodLiteral.create = (value, params) => {
  return new ZodLiteral({
    value,
    typeName: ZodFirstPartyTypeKind.ZodLiteral,
    ...processCreateParams(params)
  });
};
function createZodEnum(values, params) {
  return new ZodEnum({
    values,
    typeName: ZodFirstPartyTypeKind.ZodEnum,
    ...processCreateParams(params)
  });
}
__name(createZodEnum, "createZodEnum");
var ZodEnum = class extends ZodType {
  _parse(input) {
    if (typeof input.data !== "string") {
      const ctx = this._getOrReturnCtx(input);
      const expectedValues = this._def.values;
      addIssueToContext(ctx, {
        expected: util.joinValues(expectedValues),
        received: ctx.parsedType,
        code: ZodIssueCode.invalid_type
      });
      return INVALID;
    }
    if (!this._cache) {
      this._cache = new Set(this._def.values);
    }
    if (!this._cache.has(input.data)) {
      const ctx = this._getOrReturnCtx(input);
      const expectedValues = this._def.values;
      addIssueToContext(ctx, {
        received: ctx.data,
        code: ZodIssueCode.invalid_enum_value,
        options: expectedValues
      });
      return INVALID;
    }
    return OK(input.data);
  }
  get options() {
    return this._def.values;
  }
  get enum() {
    const enumValues = {};
    for (const val of this._def.values) {
      enumValues[val] = val;
    }
    return enumValues;
  }
  get Values() {
    const enumValues = {};
    for (const val of this._def.values) {
      enumValues[val] = val;
    }
    return enumValues;
  }
  get Enum() {
    const enumValues = {};
    for (const val of this._def.values) {
      enumValues[val] = val;
    }
    return enumValues;
  }
  extract(values, newDef = this._def) {
    return ZodEnum.create(values, {
      ...this._def,
      ...newDef
    });
  }
  exclude(values, newDef = this._def) {
    return ZodEnum.create(this.options.filter((opt) => !values.includes(opt)), {
      ...this._def,
      ...newDef
    });
  }
};
__name(ZodEnum, "ZodEnum");
ZodEnum.create = createZodEnum;
var ZodNativeEnum = class extends ZodType {
  _parse(input) {
    const nativeEnumValues = util.getValidEnumValues(this._def.values);
    const ctx = this._getOrReturnCtx(input);
    if (ctx.parsedType !== ZodParsedType.string && ctx.parsedType !== ZodParsedType.number) {
      const expectedValues = util.objectValues(nativeEnumValues);
      addIssueToContext(ctx, {
        expected: util.joinValues(expectedValues),
        received: ctx.parsedType,
        code: ZodIssueCode.invalid_type
      });
      return INVALID;
    }
    if (!this._cache) {
      this._cache = new Set(util.getValidEnumValues(this._def.values));
    }
    if (!this._cache.has(input.data)) {
      const expectedValues = util.objectValues(nativeEnumValues);
      addIssueToContext(ctx, {
        received: ctx.data,
        code: ZodIssueCode.invalid_enum_value,
        options: expectedValues
      });
      return INVALID;
    }
    return OK(input.data);
  }
  get enum() {
    return this._def.values;
  }
};
__name(ZodNativeEnum, "ZodNativeEnum");
ZodNativeEnum.create = (values, params) => {
  return new ZodNativeEnum({
    values,
    typeName: ZodFirstPartyTypeKind.ZodNativeEnum,
    ...processCreateParams(params)
  });
};
var ZodPromise = class extends ZodType {
  unwrap() {
    return this._def.type;
  }
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.promise && ctx.common.async === false) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.promise,
        received: ctx.parsedType
      });
      return INVALID;
    }
    const promisified = ctx.parsedType === ZodParsedType.promise ? ctx.data : Promise.resolve(ctx.data);
    return OK(promisified.then((data) => {
      return this._def.type.parseAsync(data, {
        path: ctx.path,
        errorMap: ctx.common.contextualErrorMap
      });
    }));
  }
};
__name(ZodPromise, "ZodPromise");
ZodPromise.create = (schema, params) => {
  return new ZodPromise({
    type: schema,
    typeName: ZodFirstPartyTypeKind.ZodPromise,
    ...processCreateParams(params)
  });
};
var ZodEffects = class extends ZodType {
  innerType() {
    return this._def.schema;
  }
  sourceType() {
    return this._def.schema._def.typeName === ZodFirstPartyTypeKind.ZodEffects ? this._def.schema.sourceType() : this._def.schema;
  }
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    const effect = this._def.effect || null;
    const checkCtx = {
      addIssue: (arg) => {
        addIssueToContext(ctx, arg);
        if (arg.fatal) {
          status.abort();
        } else {
          status.dirty();
        }
      },
      get path() {
        return ctx.path;
      }
    };
    checkCtx.addIssue = checkCtx.addIssue.bind(checkCtx);
    if (effect.type === "preprocess") {
      const processed = effect.transform(ctx.data, checkCtx);
      if (ctx.common.async) {
        return Promise.resolve(processed).then(async (processed2) => {
          if (status.value === "aborted")
            return INVALID;
          const result = await this._def.schema._parseAsync({
            data: processed2,
            path: ctx.path,
            parent: ctx
          });
          if (result.status === "aborted")
            return INVALID;
          if (result.status === "dirty")
            return DIRTY(result.value);
          if (status.value === "dirty")
            return DIRTY(result.value);
          return result;
        });
      } else {
        if (status.value === "aborted")
          return INVALID;
        const result = this._def.schema._parseSync({
          data: processed,
          path: ctx.path,
          parent: ctx
        });
        if (result.status === "aborted")
          return INVALID;
        if (result.status === "dirty")
          return DIRTY(result.value);
        if (status.value === "dirty")
          return DIRTY(result.value);
        return result;
      }
    }
    if (effect.type === "refinement") {
      const executeRefinement = /* @__PURE__ */ __name((acc) => {
        const result = effect.refinement(acc, checkCtx);
        if (ctx.common.async) {
          return Promise.resolve(result);
        }
        if (result instanceof Promise) {
          throw new Error("Async refinement encountered during synchronous parse operation. Use .parseAsync instead.");
        }
        return acc;
      }, "executeRefinement");
      if (ctx.common.async === false) {
        const inner = this._def.schema._parseSync({
          data: ctx.data,
          path: ctx.path,
          parent: ctx
        });
        if (inner.status === "aborted")
          return INVALID;
        if (inner.status === "dirty")
          status.dirty();
        executeRefinement(inner.value);
        return { status: status.value, value: inner.value };
      } else {
        return this._def.schema._parseAsync({ data: ctx.data, path: ctx.path, parent: ctx }).then((inner) => {
          if (inner.status === "aborted")
            return INVALID;
          if (inner.status === "dirty")
            status.dirty();
          return executeRefinement(inner.value).then(() => {
            return { status: status.value, value: inner.value };
          });
        });
      }
    }
    if (effect.type === "transform") {
      if (ctx.common.async === false) {
        const base = this._def.schema._parseSync({
          data: ctx.data,
          path: ctx.path,
          parent: ctx
        });
        if (!isValid(base))
          return INVALID;
        const result = effect.transform(base.value, checkCtx);
        if (result instanceof Promise) {
          throw new Error(`Asynchronous transform encountered during synchronous parse operation. Use .parseAsync instead.`);
        }
        return { status: status.value, value: result };
      } else {
        return this._def.schema._parseAsync({ data: ctx.data, path: ctx.path, parent: ctx }).then((base) => {
          if (!isValid(base))
            return INVALID;
          return Promise.resolve(effect.transform(base.value, checkCtx)).then((result) => ({
            status: status.value,
            value: result
          }));
        });
      }
    }
    util.assertNever(effect);
  }
};
__name(ZodEffects, "ZodEffects");
ZodEffects.create = (schema, effect, params) => {
  return new ZodEffects({
    schema,
    typeName: ZodFirstPartyTypeKind.ZodEffects,
    effect,
    ...processCreateParams(params)
  });
};
ZodEffects.createWithPreprocess = (preprocess, schema, params) => {
  return new ZodEffects({
    schema,
    effect: { type: "preprocess", transform: preprocess },
    typeName: ZodFirstPartyTypeKind.ZodEffects,
    ...processCreateParams(params)
  });
};
var ZodOptional = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType === ZodParsedType.undefined) {
      return OK(void 0);
    }
    return this._def.innerType._parse(input);
  }
  unwrap() {
    return this._def.innerType;
  }
};
__name(ZodOptional, "ZodOptional");
ZodOptional.create = (type, params) => {
  return new ZodOptional({
    innerType: type,
    typeName: ZodFirstPartyTypeKind.ZodOptional,
    ...processCreateParams(params)
  });
};
var ZodNullable = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType === ZodParsedType.null) {
      return OK(null);
    }
    return this._def.innerType._parse(input);
  }
  unwrap() {
    return this._def.innerType;
  }
};
__name(ZodNullable, "ZodNullable");
ZodNullable.create = (type, params) => {
  return new ZodNullable({
    innerType: type,
    typeName: ZodFirstPartyTypeKind.ZodNullable,
    ...processCreateParams(params)
  });
};
var ZodDefault = class extends ZodType {
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    let data = ctx.data;
    if (ctx.parsedType === ZodParsedType.undefined) {
      data = this._def.defaultValue();
    }
    return this._def.innerType._parse({
      data,
      path: ctx.path,
      parent: ctx
    });
  }
  removeDefault() {
    return this._def.innerType;
  }
};
__name(ZodDefault, "ZodDefault");
ZodDefault.create = (type, params) => {
  return new ZodDefault({
    innerType: type,
    typeName: ZodFirstPartyTypeKind.ZodDefault,
    defaultValue: typeof params.default === "function" ? params.default : () => params.default,
    ...processCreateParams(params)
  });
};
var ZodCatch = class extends ZodType {
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    const newCtx = {
      ...ctx,
      common: {
        ...ctx.common,
        issues: []
      }
    };
    const result = this._def.innerType._parse({
      data: newCtx.data,
      path: newCtx.path,
      parent: {
        ...newCtx
      }
    });
    if (isAsync(result)) {
      return result.then((result2) => {
        return {
          status: "valid",
          value: result2.status === "valid" ? result2.value : this._def.catchValue({
            get error() {
              return new ZodError(newCtx.common.issues);
            },
            input: newCtx.data
          })
        };
      });
    } else {
      return {
        status: "valid",
        value: result.status === "valid" ? result.value : this._def.catchValue({
          get error() {
            return new ZodError(newCtx.common.issues);
          },
          input: newCtx.data
        })
      };
    }
  }
  removeCatch() {
    return this._def.innerType;
  }
};
__name(ZodCatch, "ZodCatch");
ZodCatch.create = (type, params) => {
  return new ZodCatch({
    innerType: type,
    typeName: ZodFirstPartyTypeKind.ZodCatch,
    catchValue: typeof params.catch === "function" ? params.catch : () => params.catch,
    ...processCreateParams(params)
  });
};
var ZodNaN = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.nan) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.nan,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return { status: "valid", value: input.data };
  }
};
__name(ZodNaN, "ZodNaN");
ZodNaN.create = (params) => {
  return new ZodNaN({
    typeName: ZodFirstPartyTypeKind.ZodNaN,
    ...processCreateParams(params)
  });
};
var BRAND = Symbol("zod_brand");
var ZodBranded = class extends ZodType {
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    const data = ctx.data;
    return this._def.type._parse({
      data,
      path: ctx.path,
      parent: ctx
    });
  }
  unwrap() {
    return this._def.type;
  }
};
__name(ZodBranded, "ZodBranded");
var ZodPipeline = class extends ZodType {
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    if (ctx.common.async) {
      const handleAsync = /* @__PURE__ */ __name(async () => {
        const inResult = await this._def.in._parseAsync({
          data: ctx.data,
          path: ctx.path,
          parent: ctx
        });
        if (inResult.status === "aborted")
          return INVALID;
        if (inResult.status === "dirty") {
          status.dirty();
          return DIRTY(inResult.value);
        } else {
          return this._def.out._parseAsync({
            data: inResult.value,
            path: ctx.path,
            parent: ctx
          });
        }
      }, "handleAsync");
      return handleAsync();
    } else {
      const inResult = this._def.in._parseSync({
        data: ctx.data,
        path: ctx.path,
        parent: ctx
      });
      if (inResult.status === "aborted")
        return INVALID;
      if (inResult.status === "dirty") {
        status.dirty();
        return {
          status: "dirty",
          value: inResult.value
        };
      } else {
        return this._def.out._parseSync({
          data: inResult.value,
          path: ctx.path,
          parent: ctx
        });
      }
    }
  }
  static create(a, b) {
    return new ZodPipeline({
      in: a,
      out: b,
      typeName: ZodFirstPartyTypeKind.ZodPipeline
    });
  }
};
__name(ZodPipeline, "ZodPipeline");
var ZodReadonly = class extends ZodType {
  _parse(input) {
    const result = this._def.innerType._parse(input);
    const freeze = /* @__PURE__ */ __name((data) => {
      if (isValid(data)) {
        data.value = Object.freeze(data.value);
      }
      return data;
    }, "freeze");
    return isAsync(result) ? result.then((data) => freeze(data)) : freeze(result);
  }
  unwrap() {
    return this._def.innerType;
  }
};
__name(ZodReadonly, "ZodReadonly");
ZodReadonly.create = (type, params) => {
  return new ZodReadonly({
    innerType: type,
    typeName: ZodFirstPartyTypeKind.ZodReadonly,
    ...processCreateParams(params)
  });
};
function cleanParams(params, data) {
  const p = typeof params === "function" ? params(data) : typeof params === "string" ? { message: params } : params;
  const p2 = typeof p === "string" ? { message: p } : p;
  return p2;
}
__name(cleanParams, "cleanParams");
function custom(check, _params = {}, fatal) {
  if (check)
    return ZodAny.create().superRefine((data, ctx) => {
      const r = check(data);
      if (r instanceof Promise) {
        return r.then((r2) => {
          if (!r2) {
            const params = cleanParams(_params, data);
            const _fatal = params.fatal ?? fatal ?? true;
            ctx.addIssue({ code: "custom", ...params, fatal: _fatal });
          }
        });
      }
      if (!r) {
        const params = cleanParams(_params, data);
        const _fatal = params.fatal ?? fatal ?? true;
        ctx.addIssue({ code: "custom", ...params, fatal: _fatal });
      }
      return;
    });
  return ZodAny.create();
}
__name(custom, "custom");
var late = {
  object: ZodObject.lazycreate
};
var ZodFirstPartyTypeKind;
(function(ZodFirstPartyTypeKind2) {
  ZodFirstPartyTypeKind2["ZodString"] = "ZodString";
  ZodFirstPartyTypeKind2["ZodNumber"] = "ZodNumber";
  ZodFirstPartyTypeKind2["ZodNaN"] = "ZodNaN";
  ZodFirstPartyTypeKind2["ZodBigInt"] = "ZodBigInt";
  ZodFirstPartyTypeKind2["ZodBoolean"] = "ZodBoolean";
  ZodFirstPartyTypeKind2["ZodDate"] = "ZodDate";
  ZodFirstPartyTypeKind2["ZodSymbol"] = "ZodSymbol";
  ZodFirstPartyTypeKind2["ZodUndefined"] = "ZodUndefined";
  ZodFirstPartyTypeKind2["ZodNull"] = "ZodNull";
  ZodFirstPartyTypeKind2["ZodAny"] = "ZodAny";
  ZodFirstPartyTypeKind2["ZodUnknown"] = "ZodUnknown";
  ZodFirstPartyTypeKind2["ZodNever"] = "ZodNever";
  ZodFirstPartyTypeKind2["ZodVoid"] = "ZodVoid";
  ZodFirstPartyTypeKind2["ZodArray"] = "ZodArray";
  ZodFirstPartyTypeKind2["ZodObject"] = "ZodObject";
  ZodFirstPartyTypeKind2["ZodUnion"] = "ZodUnion";
  ZodFirstPartyTypeKind2["ZodDiscriminatedUnion"] = "ZodDiscriminatedUnion";
  ZodFirstPartyTypeKind2["ZodIntersection"] = "ZodIntersection";
  ZodFirstPartyTypeKind2["ZodTuple"] = "ZodTuple";
  ZodFirstPartyTypeKind2["ZodRecord"] = "ZodRecord";
  ZodFirstPartyTypeKind2["ZodMap"] = "ZodMap";
  ZodFirstPartyTypeKind2["ZodSet"] = "ZodSet";
  ZodFirstPartyTypeKind2["ZodFunction"] = "ZodFunction";
  ZodFirstPartyTypeKind2["ZodLazy"] = "ZodLazy";
  ZodFirstPartyTypeKind2["ZodLiteral"] = "ZodLiteral";
  ZodFirstPartyTypeKind2["ZodEnum"] = "ZodEnum";
  ZodFirstPartyTypeKind2["ZodEffects"] = "ZodEffects";
  ZodFirstPartyTypeKind2["ZodNativeEnum"] = "ZodNativeEnum";
  ZodFirstPartyTypeKind2["ZodOptional"] = "ZodOptional";
  ZodFirstPartyTypeKind2["ZodNullable"] = "ZodNullable";
  ZodFirstPartyTypeKind2["ZodDefault"] = "ZodDefault";
  ZodFirstPartyTypeKind2["ZodCatch"] = "ZodCatch";
  ZodFirstPartyTypeKind2["ZodPromise"] = "ZodPromise";
  ZodFirstPartyTypeKind2["ZodBranded"] = "ZodBranded";
  ZodFirstPartyTypeKind2["ZodPipeline"] = "ZodPipeline";
  ZodFirstPartyTypeKind2["ZodReadonly"] = "ZodReadonly";
})(ZodFirstPartyTypeKind || (ZodFirstPartyTypeKind = {}));
var instanceOfType = /* @__PURE__ */ __name((cls, params = {
  message: `Input not instance of ${cls.name}`
}) => custom((data) => data instanceof cls, params), "instanceOfType");
var stringType = ZodString.create;
var numberType = ZodNumber.create;
var nanType = ZodNaN.create;
var bigIntType = ZodBigInt.create;
var booleanType = ZodBoolean.create;
var dateType = ZodDate.create;
var symbolType = ZodSymbol.create;
var undefinedType = ZodUndefined.create;
var nullType = ZodNull.create;
var anyType = ZodAny.create;
var unknownType = ZodUnknown.create;
var neverType = ZodNever.create;
var voidType = ZodVoid.create;
var arrayType = ZodArray.create;
var objectType = ZodObject.create;
var strictObjectType = ZodObject.strictCreate;
var unionType = ZodUnion.create;
var discriminatedUnionType = ZodDiscriminatedUnion.create;
var intersectionType = ZodIntersection.create;
var tupleType = ZodTuple.create;
var recordType = ZodRecord.create;
var mapType = ZodMap.create;
var setType = ZodSet.create;
var functionType = ZodFunction.create;
var lazyType = ZodLazy.create;
var literalType = ZodLiteral.create;
var enumType = ZodEnum.create;
var nativeEnumType = ZodNativeEnum.create;
var promiseType = ZodPromise.create;
var effectsType = ZodEffects.create;
var optionalType = ZodOptional.create;
var nullableType = ZodNullable.create;
var preprocessType = ZodEffects.createWithPreprocess;
var pipelineType = ZodPipeline.create;
var ostring = /* @__PURE__ */ __name(() => stringType().optional(), "ostring");
var onumber = /* @__PURE__ */ __name(() => numberType().optional(), "onumber");
var oboolean = /* @__PURE__ */ __name(() => booleanType().optional(), "oboolean");
var coerce = {
  string: (arg) => ZodString.create({ ...arg, coerce: true }),
  number: (arg) => ZodNumber.create({ ...arg, coerce: true }),
  boolean: (arg) => ZodBoolean.create({
    ...arg,
    coerce: true
  }),
  bigint: (arg) => ZodBigInt.create({ ...arg, coerce: true }),
  date: (arg) => ZodDate.create({ ...arg, coerce: true })
};
var NEVER = INVALID;

// ../types/dist/schemas.js
var StringValueSchema = external_exports.object({
  type: external_exports.literal("string"),
  value: external_exports.string()
});
var MonolingualTextValueSchema = external_exports.object({
  type: external_exports.literal("monolingualtext"),
  value: external_exports.object({
    text: external_exports.string(),
    language: external_exports.string()
  })
});
var WikibaseEntityIdValueSchema = external_exports.object({
  type: external_exports.literal("wikibase-entityid"),
  value: external_exports.object({
    "entity-type": external_exports.enum(["item", "property", "lexeme", "form", "sense"]),
    "numeric-id": external_exports.number(),
    id: external_exports.string()
  })
});
var GlobeCoordinateValueSchema = external_exports.object({
  type: external_exports.literal("globecoordinate"),
  value: external_exports.object({
    latitude: external_exports.number(),
    longitude: external_exports.number(),
    altitude: external_exports.number().nullable(),
    precision: external_exports.number().nullable(),
    globe: external_exports.string()
  })
});
var QuantityValueSchema = external_exports.object({
  type: external_exports.literal("quantity"),
  value: external_exports.object({
    amount: external_exports.string(),
    unit: external_exports.string(),
    upperBound: external_exports.string().optional(),
    lowerBound: external_exports.string().optional()
  })
});
var TimeValueSchema = external_exports.object({
  type: external_exports.literal("time"),
  value: external_exports.object({
    time: external_exports.string(),
    timezone: external_exports.number(),
    before: external_exports.number(),
    after: external_exports.number(),
    precision: external_exports.number(),
    calendarmodel: external_exports.string()
  })
});
var ExternalIdValueSchema = external_exports.object({
  type: external_exports.literal("external-id"),
  value: external_exports.string()
});
var UrlValueSchema = external_exports.object({
  type: external_exports.literal("url"),
  value: external_exports.string()
});
var CommonsMediaValueSchema = external_exports.object({
  type: external_exports.literal("commonsMedia"),
  value: external_exports.string()
});
var GeoShapeValueSchema = external_exports.object({
  type: external_exports.literal("geo-shape"),
  value: external_exports.string()
});
var TabularDataValueSchema = external_exports.object({
  type: external_exports.literal("tabular-data"),
  value: external_exports.string()
});
var MathValueSchema = external_exports.object({
  type: external_exports.literal("math"),
  value: external_exports.string()
});
var MusicalNotationValueSchema = external_exports.object({
  type: external_exports.literal("musical-notation"),
  value: external_exports.string()
});
var WikibaseLexemeIdValueSchema = external_exports.object({
  type: external_exports.literal("wikibase-lexeme"),
  value: external_exports.object({
    "entity-type": external_exports.literal("lexeme"),
    "numeric-id": external_exports.number(),
    id: external_exports.string()
  })
});
var WikibaseFormIdValueSchema = external_exports.object({
  type: external_exports.literal("wikibase-form"),
  value: external_exports.object({
    "entity-type": external_exports.literal("form"),
    id: external_exports.string()
  })
});
var WikibaseSenseIdValueSchema = external_exports.object({
  type: external_exports.literal("wikibase-sense"),
  value: external_exports.object({
    "entity-type": external_exports.literal("sense"),
    id: external_exports.string()
  })
});
var DataValueSchema = external_exports.discriminatedUnion("type", [
  StringValueSchema,
  MonolingualTextValueSchema,
  WikibaseEntityIdValueSchema,
  GlobeCoordinateValueSchema,
  QuantityValueSchema,
  TimeValueSchema,
  ExternalIdValueSchema,
  UrlValueSchema,
  CommonsMediaValueSchema,
  GeoShapeValueSchema,
  TabularDataValueSchema,
  MathValueSchema,
  MusicalNotationValueSchema,
  WikibaseLexemeIdValueSchema,
  WikibaseFormIdValueSchema,
  WikibaseSenseIdValueSchema
]);
var SnakTypeSchema = external_exports.enum(["value", "somevalue", "novalue"]);
var DataTypeSchema = external_exports.enum([
  "commonsMedia",
  "external-id",
  "geo-shape",
  "globe-coordinate",
  "math",
  "monolingualtext",
  "musical-notation",
  "quantity",
  "string",
  "tabular-data",
  "time",
  "url",
  "wikibase-form",
  "wikibase-item",
  "wikibase-lexeme",
  "wikibase-property",
  "wikibase-sense"
]);
var SnakSchema = external_exports.object({
  snaktype: SnakTypeSchema,
  property: external_exports.string(),
  hash: external_exports.string().optional(),
  datavalue: DataValueSchema.optional(),
  datatype: DataTypeSchema.optional()
});
var SnakGroupSchema = external_exports.record(external_exports.string(), external_exports.array(SnakSchema));
var ReferenceSchema = external_exports.object({
  hash: external_exports.string(),
  snaks: SnakGroupSchema,
  "snaks-order": external_exports.array(external_exports.string())
});
var StatementRankSchema = external_exports.enum(["deprecated", "normal", "preferred"]);
var StatementSchema = external_exports.object({
  mainsnak: SnakSchema,
  type: external_exports.literal("statement"),
  id: external_exports.string(),
  rank: StatementRankSchema,
  qualifiers: SnakGroupSchema.optional(),
  "qualifiers-order": external_exports.array(external_exports.string()).optional(),
  references: external_exports.array(ReferenceSchema).optional()
});
var ClaimsSchema = external_exports.record(external_exports.string(), external_exports.array(StatementSchema));
var EntityTypeSchema = external_exports.enum(["item", "property", "lexeme"]);
var MultilingualTextSchema = external_exports.object({
  language: external_exports.string(),
  value: external_exports.string()
});
var TermRecordSchema = external_exports.record(external_exports.string(), MultilingualTextSchema);
var AliasEntrySchema = external_exports.object({
  language: external_exports.string(),
  value: external_exports.string()
});
var AliasRecordSchema = external_exports.record(external_exports.string(), external_exports.array(AliasEntrySchema));
var SiteLinkSchema = external_exports.object({
  site: external_exports.string(),
  title: external_exports.string(),
  badges: external_exports.array(external_exports.string()),
  url: external_exports.string().optional()
});
var SiteLinkRecordSchema = external_exports.record(external_exports.string(), SiteLinkSchema);
var BaseEntitySchema = external_exports.object({
  type: EntityTypeSchema,
  id: external_exports.string(),
  labels: TermRecordSchema,
  descriptions: TermRecordSchema,
  aliases: AliasRecordSchema,
  claims: ClaimsSchema,
  lastrevid: external_exports.number().optional(),
  modified: external_exports.string().optional()
});
var LexemeFormSchema = external_exports.object({
  id: external_exports.string(),
  representations: TermRecordSchema,
  grammaticalFeatures: external_exports.array(external_exports.string()),
  claims: ClaimsSchema
});
var LexemeSenseSchema = external_exports.object({
  id: external_exports.string(),
  glosses: TermRecordSchema,
  claims: ClaimsSchema
});
var ItemSchema = BaseEntitySchema.extend({
  type: external_exports.literal("item"),
  sitelinks: SiteLinkRecordSchema
});
var PropertySchema = BaseEntitySchema.extend({
  type: external_exports.literal("property"),
  datatype: external_exports.string()
});
var LexemeSchema = BaseEntitySchema.extend({
  type: external_exports.literal("lexeme"),
  lexicalCategory: external_exports.string(),
  language: external_exports.string(),
  forms: external_exports.array(LexemeFormSchema),
  senses: external_exports.array(LexemeSenseSchema)
});
var WikidataEntitySchema = external_exports.discriminatedUnion("type", [
  ItemSchema,
  PropertySchema,
  LexemeSchema
]);
var SearchResultItemSchema = external_exports.object({
  id: external_exports.string(),
  title: external_exports.string(),
  pageid: external_exports.number().optional(),
  display: external_exports.object({
    label: external_exports.object({
      value: external_exports.string(),
      language: external_exports.string()
    }).optional(),
    description: external_exports.object({
      value: external_exports.string(),
      language: external_exports.string()
    }).optional()
  }).optional(),
  repository: external_exports.string().optional(),
  url: external_exports.string().optional(),
  concepturi: external_exports.string().optional(),
  label: external_exports.string().optional(),
  description: external_exports.string().optional(),
  match: external_exports.object({
    type: external_exports.string(),
    language: external_exports.string().optional(),
    text: external_exports.string().optional()
  }).optional(),
  aliases: external_exports.array(external_exports.string()).optional()
});
var SearchResponseSchema = external_exports.object({
  searchinfo: external_exports.object({
    search: external_exports.string()
  }).optional(),
  search: external_exports.array(SearchResultItemSchema),
  "search-continue": external_exports.number().optional(),
  success: external_exports.number().optional()
});
var GetEntitiesResponseSchema = external_exports.object({
  entities: external_exports.record(external_exports.string(), WikidataEntitySchema),
  success: external_exports.number().optional()
});
var ApiErrorSchema = external_exports.object({
  code: external_exports.string(),
  info: external_exports.string(),
  "*": external_exports.string().optional()
});
var ApiResponseSchema = external_exports.object({
  error: ApiErrorSchema.optional(),
  success: external_exports.number().optional(),
  warnings: external_exports.record(external_exports.string(), external_exports.object({
    "*": external_exports.string().optional(),
    warnings: external_exports.string().optional()
  })).optional()
});

// ../../../org-ai-core/packages/cache/dist/constants.js
var DEFAULT_TTL_MS = 5 * 60 * 1e3;

// ../../../org-ai-core/packages/cache/dist/keys.js
var compactCacheKeys = {
  /** Build a compact key for a single entity */
  entity: (prefix, id) => `${prefix}:e:${id}`,
  /** Build a compact key for multiple entities (sorted for consistency) */
  entities: (prefix, ids) => `${prefix}:es:${[...ids].sort().join(",")}`,
  /** Build a compact key for search queries */
  search: (prefix, query, lang, opts) => {
    const parts = [prefix, "s", encodeURIComponent(query.toLowerCase()), lang];
    if (opts?.type)
      parts.push(`t:${opts.type}`);
    if (opts?.limit)
      parts.push(`l:${opts.limit}`);
    if (opts?.offset)
      parts.push(`o:${opts.offset}`);
    return parts.join(":");
  },
  /** Build a compact key for autocomplete queries */
  autocomplete: (prefix, query, lang, limit) => {
    const parts = [prefix, "ac", encodeURIComponent(query.toLowerCase()), lang];
    if (limit)
      parts.push(`l:${limit}`);
    return parts.join(":");
  },
  /** Build a compact key for external ID lookups */
  lookup: (prefix, property, value) => `${prefix}:lu:${property}:${encodeURIComponent(value)}`,
  /** Build a compact key for geo nearby queries */
  geo: (prefix, lat, lng, radius, opts) => {
    const rLat = Math.round(lat * 1e3) / 1e3;
    const rLng = Math.round(lng * 1e3) / 1e3;
    const parts = [prefix, "geo", `${rLat},${rLng}`, `r:${radius}`];
    if (opts?.limit)
      parts.push(`l:${opts.limit}`);
    if (opts?.type)
      parts.push(`t:${opts.type}`);
    return parts.join(":");
  },
  /** Build a compact key for manifest/metadata */
  manifest: (prefix) => `${prefix}:manifest`,
  /** Build a compact key for related entities */
  related: (prefix, entityId, property, direction, limit) => {
    const parts = [prefix, "rel", entityId, property, direction === "forward" ? "f" : "r"];
    if (limit)
      parts.push(`l:${limit}`);
    return parts.join(":");
  },
  /** Build a compact key for hierarchy */
  hierarchy: (prefix, id, direction) => `${prefix}:h:${id}:${direction === "ancestors" ? "a" : "d"}`,
  /** Build a compact key for concordance lookups */
  concordance: (prefix, source, id) => `${prefix}:c:${source}:${encodeURIComponent(id)}`
};

// ../../../org-ai-core/packages/worker/dist/cache.js
var kvCache = {
  async get(kv, key) {
    try {
      const cached = await kv.get(key, "json");
      if (!cached)
        return null;
      const entry = cached;
      const age = Math.floor((Date.now() - entry.timestamp) / 1e3);
      if (age > entry.ttl) {
        kv.delete(key).catch((error3) => {
          console.error("KV cache delete error (expired entry):", { key, error: error3 });
        });
        return null;
      }
      return { data: entry.data, age };
    } catch (error3) {
      console.error("KV cache get error:", { key, error: error3 });
      return null;
    }
  },
  async set(kv, key, data, ttl) {
    try {
      const entry = { data, timestamp: Date.now(), ttl };
      await kv.put(key, JSON.stringify(entry), { expirationTtl: ttl });
    } catch (error3) {
      console.error("KV cache set error:", error3);
    }
  },
  async delete(kv, key) {
    try {
      await kv.delete(key);
    } catch (error3) {
      console.error("KV cache delete error:", { key, error: error3 });
    }
  },
  async deletePrefix(kv, prefix) {
    try {
      const list = await kv.list({ prefix });
      const keys = list.keys.map((k) => k.name);
      await Promise.all(keys.map((key) => kv.delete(key)));
      return keys.length;
    } catch (error3) {
      console.error("KV cache deletePrefix error:", { prefix, error: error3 });
      return 0;
    }
  },
  async healthCheck(kv) {
    try {
      const testKey = "__health__";
      const testValue = Date.now().toString();
      await kv.put(testKey, testValue, { expirationTtl: 60 });
      const retrieved = await kv.get(testKey);
      await kv.delete(testKey);
      return retrieved === testValue;
    } catch (error3) {
      console.error("KV cache healthCheck error:", error3);
      return false;
    }
  }
};
var cacheKeys = compactCacheKeys;

// src/lib/cache.ts
var DEFAULT_CACHE_TTLS = {
  entity: 3600,
  // 1 hour
  search: 300,
  // 5 minutes
  manifest: 86400,
  // 24 hours
  types: 86400,
  // 24 hours
  geo: 3600
  // 1 hour
};
var CACHE_PREFIXES = {
  entity: "e:",
  entities: "es:",
  search: "s:",
  autocomplete: "ac:",
  lookup: "lu:",
  geo: "geo:",
  types: "t:",
  related: "rel:",
  manifest: "manifest"
};
var PREFIX = "wiki";
async function cacheGet(env2, key) {
  return kvCache.get(env2.CACHE, key);
}
__name(cacheGet, "cacheGet");
async function cacheSet(env2, key, data, ttl) {
  return kvCache.set(env2.CACHE, key, data, ttl);
}
__name(cacheSet, "cacheSet");
async function checkCacheHealth(env2) {
  return kvCache.healthCheck(env2.CACHE);
}
__name(checkCacheHealth, "checkCacheHealth");
function entityCacheKey(id) {
  return cacheKeys.entity(PREFIX, id);
}
__name(entityCacheKey, "entityCacheKey");
function searchCacheKey(query, language, type, limit, offset) {
  return cacheKeys.search(PREFIX, query, language, { type, limit, offset });
}
__name(searchCacheKey, "searchCacheKey");
function autocompleteCacheKey(query, language, limit) {
  return cacheKeys.autocomplete(PREFIX, query, language, limit);
}
__name(autocompleteCacheKey, "autocompleteCacheKey");
function lookupCacheKey(property, value) {
  return cacheKeys.lookup(PREFIX, property, value);
}
__name(lookupCacheKey, "lookupCacheKey");
function geoCacheKey(lat, lng, radius, limit, type) {
  return cacheKeys.geo(PREFIX, lat, lng, radius, { limit, type });
}
__name(geoCacheKey, "geoCacheKey");
function geoBoundsCacheKey(minLat, maxLat, minLng, maxLng, limit, type) {
  return cacheKeys.geo(PREFIX, (minLat + maxLat) / 2, (minLng + maxLng) / 2, 0, { limit, type });
}
__name(geoBoundsCacheKey, "geoBoundsCacheKey");
function typesCacheKey(typeId, limit, offset) {
  return `${PREFIX}:t:${typeId}${limit ? `:l:${limit}` : ""}${offset ? `:o:${offset}` : ""}`;
}
__name(typesCacheKey, "typesCacheKey");
function relatedCacheKey(entityId, property, direction, limit) {
  const parts = [PREFIX, "rel", entityId, property, direction === "forward" ? "fwd" : "rev"];
  if (limit)
    parts.push(`l:${limit}`);
  return parts.join(":");
}
__name(relatedCacheKey, "relatedCacheKey");

// src/lib/manifest.ts
var cachedManifest = null;
var manifestLoadTime = 0;
var MANIFEST_MEMORY_TTL = 6e4;
async function loadManifest(env2) {
  if (cachedManifest && Date.now() - manifestLoadTime < MANIFEST_MEMORY_TTL) {
    return cachedManifest;
  }
  const kvCached = await cacheGet(env2, CACHE_PREFIXES.manifest);
  if (kvCached) {
    cachedManifest = kvCached.data;
    manifestLoadTime = Date.now();
    return kvCached.data;
  }
  try {
    const response = await fetchAsset(env2, "manifest.json");
    if (!response.ok) {
      console.error(`Failed to load manifest: ${response.status}`);
      return null;
    }
    const manifest = await response.json();
    await cacheSet(env2, CACHE_PREFIXES.manifest, manifest, DEFAULT_CACHE_TTLS.manifest);
    cachedManifest = manifest;
    manifestLoadTime = Date.now();
    return manifest;
  } catch (error3) {
    console.error("Error loading manifest:", error3);
    return null;
  }
}
__name(loadManifest, "loadManifest");
var PARTITION_TYPE_MAP = {
  Q13442814: "scholarly",
  Q5: "humans",
  Q16521: "taxons",
  Q515: "places",
  Q6256: "places",
  Q7275: "places",
  Q3624078: "places",
  Q5107: "places",
  Q8502: "places",
  Q4022: "places",
  Q23397: "places",
  Q23442: "places",
  Q486972: "places",
  Q532: "places",
  Q3957: "places",
  Q15284: "places",
  Q35657: "places",
  Q10864048: "places",
  Q523: "astronomical",
  Q3863: "astronomical",
  Q634: "astronomical",
  Q2247863: "astronomical",
  Q318: "astronomical",
  Q67206691: "astronomical",
  Q17444909: "astronomical",
  Q43229: "organizations",
  Q4830453: "organizations",
  Q3918: "organizations",
  Q327333: "organizations",
  Q163740: "organizations",
  Q7278: "organizations",
  Q476028: "organizations",
  Q11424: "works",
  Q571: "works",
  Q482994: "works",
  Q7366: "works",
  Q7889: "works",
  Q5398426: "works",
  Q7725634: "works",
  Q47461344: "works",
  Q215380: "works",
  Q483394: "works"
};
var PARTITION_SIZES = {
  scholarly: 1e6,
  humans: 5e5,
  taxons: 5e5,
  places: 5e5,
  astronomical: 5e5,
  organizations: 5e5,
  works: 5e5,
  general: 5e5
};
function getPartitionForType(typeId) {
  return PARTITION_TYPE_MAP[typeId] ?? "general";
}
__name(getPartitionForType, "getPartitionForType");
function getFilesForEntityId(manifest, entityId) {
  const entityType = getEntityType(entityId);
  if (entityType === "property") {
    return manifest.properties.file ? [manifest.properties.file] : [];
  }
  if (entityType === "lexeme") {
    return [];
  }
  const numericId = getNumericId(entityId);
  if (numericId === null)
    return [];
  const files = [];
  for (const [partitionName, partition] of Object.entries(manifest.partitions)) {
    if (!partition.ranges)
      continue;
    for (const range of partition.ranges) {
      if (numericId >= range.startId && numericId <= range.endId) {
        files.push(range.file);
      }
    }
    if (!partition.ranges || partition.ranges.length === 0) {
      const subPartitionSize = PARTITION_SIZES[partitionName];
      const fileIndex = Math.floor(numericId / subPartitionSize);
      const fileName = `${partitionName}/${String(fileIndex).padStart(4, "0")}.parquet`;
      if (partition.files.includes(fileName)) {
        files.push(fileName);
      }
    }
  }
  return files;
}
__name(getFilesForEntityId, "getFilesForEntityId");
function getExternalIdFile(manifest, propertyId) {
  if (!manifest.externalIds?.properties[propertyId]) {
    return null;
  }
  const files = manifest.externalIds.properties[propertyId].files;
  return files.length > 0 ? files[0] : null;
}
__name(getExternalIdFile, "getExternalIdFile");
function getGeoIndexFile(manifest, geohash) {
  if (!manifest.geo?.cells)
    return null;
  for (const [prefix, cell] of Object.entries(manifest.geo.cells)) {
    if (geohash.startsWith(prefix)) {
      return cell.file;
    }
  }
  return null;
}
__name(getGeoIndexFile, "getGeoIndexFile");
function getSearchIndexFiles(manifest, language) {
  if (!manifest.search?.languages[language]) {
    return manifest.search?.languages["en"]?.files ?? [];
  }
  return manifest.search.languages[language].files;
}
__name(getSearchIndexFiles, "getSearchIndexFiles");
function getTypeInstanceFiles(manifest, typeId) {
  return manifest.typeInstances?.[typeId]?.files ?? [];
}
__name(getTypeInstanceFiles, "getTypeInstanceFiles");
async function fetchAsset(env2, path) {
  const url = env2.ASSETS_BASE_URL ? `${env2.ASSETS_BASE_URL}/${path}` : `https://wiki.org.ai/data/${path}`;
  return env2.ASSETS.fetch(new Request(url));
}
__name(fetchAsset, "fetchAsset");
async function fetchAssetRange(env2, path, start, end) {
  const url = env2.ASSETS_BASE_URL ? `${env2.ASSETS_BASE_URL}/${path}` : `https://wiki.org.ai/data/${path}`;
  return env2.ASSETS.fetch(new Request(url, {
    headers: {
      "Range": `bytes=${start}-${end - 1}`
    }
  }));
}
__name(fetchAssetRange, "fetchAssetRange");
function getPartitionStats(manifest) {
  const stats = {};
  for (const [name, partition] of Object.entries(manifest.partitions)) {
    stats[name] = {
      count: partition.count,
      files: partition.files.length
    };
  }
  return stats;
}
__name(getPartitionStats, "getPartitionStats");
async function checkManifestHealth(env2) {
  const manifest = await loadManifest(env2);
  return manifest !== null && manifest.totalFiles > 0;
}
__name(checkManifestHealth, "checkManifestHealth");

// ../../node_modules/.pnpm/hyparquet@1.24.1/node_modules/hyparquet/src/constants.js
var ParquetTypes = [
  "BOOLEAN",
  "INT32",
  "INT64",
  "INT96",
  // deprecated
  "FLOAT",
  "DOUBLE",
  "BYTE_ARRAY",
  "FIXED_LEN_BYTE_ARRAY"
];
var Encodings = [
  "PLAIN",
  "GROUP_VAR_INT",
  // deprecated
  "PLAIN_DICTIONARY",
  "RLE",
  "BIT_PACKED",
  // deprecated
  "DELTA_BINARY_PACKED",
  "DELTA_LENGTH_BYTE_ARRAY",
  "DELTA_BYTE_ARRAY",
  "RLE_DICTIONARY",
  "BYTE_STREAM_SPLIT"
];
var FieldRepetitionTypes = [
  "REQUIRED",
  "OPTIONAL",
  "REPEATED"
];
var ConvertedTypes = [
  "UTF8",
  "MAP",
  "MAP_KEY_VALUE",
  "LIST",
  "ENUM",
  "DECIMAL",
  "DATE",
  "TIME_MILLIS",
  "TIME_MICROS",
  "TIMESTAMP_MILLIS",
  "TIMESTAMP_MICROS",
  "UINT_8",
  "UINT_16",
  "UINT_32",
  "UINT_64",
  "INT_8",
  "INT_16",
  "INT_32",
  "INT_64",
  "JSON",
  "BSON",
  "INTERVAL"
];
var CompressionCodecs = [
  "UNCOMPRESSED",
  "SNAPPY",
  "GZIP",
  "LZO",
  "BROTLI",
  "LZ4",
  "ZSTD",
  "LZ4_RAW"
];
var PageTypes = [
  "DATA_PAGE",
  "INDEX_PAGE",
  "DICTIONARY_PAGE",
  "DATA_PAGE_V2"
];
var EdgeInterpolationAlgorithms = [
  "SPHERICAL",
  "VINCENTY",
  "THOMAS",
  "ANDOYER",
  "KARNEY"
];

// ../../node_modules/.pnpm/hyparquet@1.24.1/node_modules/hyparquet/src/wkb.js
function wkbToGeojson(reader) {
  const flags = getFlags(reader);
  if (flags.type === 1) {
    return { type: "Point", coordinates: readPosition(reader, flags) };
  } else if (flags.type === 2) {
    return { type: "LineString", coordinates: readLine(reader, flags) };
  } else if (flags.type === 3) {
    return { type: "Polygon", coordinates: readPolygon(reader, flags) };
  } else if (flags.type === 4) {
    const points = [];
    for (let i = 0; i < flags.count; i++) {
      points.push(readPosition(reader, getFlags(reader)));
    }
    return { type: "MultiPoint", coordinates: points };
  } else if (flags.type === 5) {
    const lines = [];
    for (let i = 0; i < flags.count; i++) {
      lines.push(readLine(reader, getFlags(reader)));
    }
    return { type: "MultiLineString", coordinates: lines };
  } else if (flags.type === 6) {
    const polygons = [];
    for (let i = 0; i < flags.count; i++) {
      polygons.push(readPolygon(reader, getFlags(reader)));
    }
    return { type: "MultiPolygon", coordinates: polygons };
  } else if (flags.type === 7) {
    const geometries = [];
    for (let i = 0; i < flags.count; i++) {
      geometries.push(wkbToGeojson(reader));
    }
    return { type: "GeometryCollection", geometries };
  } else {
    throw new Error(`Unsupported geometry type: ${flags.type}`);
  }
}
__name(wkbToGeojson, "wkbToGeojson");
function getFlags(reader) {
  const { view } = reader;
  const littleEndian = view.getUint8(reader.offset++) === 1;
  const rawType = view.getUint32(reader.offset, littleEndian);
  reader.offset += 4;
  const type = rawType % 1e3;
  const flags = Math.floor(rawType / 1e3);
  let count3 = 0;
  if (type > 1 && type <= 7) {
    count3 = view.getUint32(reader.offset, littleEndian);
    reader.offset += 4;
  }
  let dim = 2;
  if (flags)
    dim++;
  if (flags === 3)
    dim++;
  return { littleEndian, type, dim, count: count3 };
}
__name(getFlags, "getFlags");
function readPosition(reader, flags) {
  const points = [];
  for (let i = 0; i < flags.dim; i++) {
    const coord = reader.view.getFloat64(reader.offset, flags.littleEndian);
    reader.offset += 8;
    points.push(coord);
  }
  return points;
}
__name(readPosition, "readPosition");
function readLine(reader, flags) {
  const points = [];
  for (let i = 0; i < flags.count; i++) {
    points.push(readPosition(reader, flags));
  }
  return points;
}
__name(readLine, "readLine");
function readPolygon(reader, flags) {
  const { view } = reader;
  const rings = [];
  for (let r = 0; r < flags.count; r++) {
    const count3 = view.getUint32(reader.offset, flags.littleEndian);
    reader.offset += 4;
    rings.push(readLine(reader, { ...flags, count: count3 }));
  }
  return rings;
}
__name(readPolygon, "readPolygon");

// ../../node_modules/.pnpm/hyparquet@1.24.1/node_modules/hyparquet/src/convert.js
var decoder = new TextDecoder();
var DEFAULT_PARSERS = {
  timestampFromMilliseconds(millis) {
    return new Date(Number(millis));
  },
  timestampFromMicroseconds(micros) {
    return new Date(Number(micros / 1000n));
  },
  timestampFromNanoseconds(nanos) {
    return new Date(Number(nanos / 1000000n));
  },
  dateFromDays(days) {
    return new Date(days * 864e5);
  },
  stringFromBytes(bytes) {
    return bytes && decoder.decode(bytes);
  },
  geometryFromBytes(bytes) {
    return bytes && wkbToGeojson({ view: new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), offset: 0 });
  },
  geographyFromBytes(bytes) {
    return bytes && wkbToGeojson({ view: new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), offset: 0 });
  }
};
function convertWithDictionary(data, dictionary, encoding, columnDecoder) {
  if (dictionary && encoding.endsWith("_DICTIONARY")) {
    let output = data;
    if (data instanceof Uint8Array && !(dictionary instanceof Uint8Array)) {
      output = new dictionary.constructor(data.length);
    }
    for (let i = 0; i < data.length; i++) {
      output[i] = dictionary[data[i]];
    }
    return output;
  } else {
    return convert(data, columnDecoder);
  }
}
__name(convertWithDictionary, "convertWithDictionary");
function convert(data, columnDecoder) {
  const { element, parsers, utf8 = true, schemaPath } = columnDecoder;
  const { type, converted_type: ctype, logical_type: ltype } = element;
  const isVariant = schemaPath?.some((s) => s.element.logical_type?.type === "VARIANT");
  if (isVariant && type === "BYTE_ARRAY" && ctype !== "UTF8" && ltype?.type !== "STRING") {
    return data;
  }
  if (ctype === "DECIMAL") {
    const scale = element.scale || 0;
    const factor = 10 ** -scale;
    const arr = new Array(data.length);
    for (let i = 0; i < arr.length; i++) {
      if (data[i] instanceof Uint8Array) {
        arr[i] = parseDecimal(data[i]) * factor;
      } else {
        arr[i] = Number(data[i]) * factor;
      }
    }
    return arr;
  }
  if (!ctype && type === "INT96") {
    return Array.from(data).map((v) => parsers.timestampFromNanoseconds(parseInt96Nanos(v)));
  }
  if (ctype === "DATE") {
    return Array.from(data).map((v) => parsers.dateFromDays(v));
  }
  if (ctype === "TIMESTAMP_MILLIS") {
    return Array.from(data).map((v) => parsers.timestampFromMilliseconds(v));
  }
  if (ctype === "TIMESTAMP_MICROS") {
    return Array.from(data).map((v) => parsers.timestampFromMicroseconds(v));
  }
  if (ctype === "JSON") {
    return data.map((v) => JSON.parse(decoder.decode(v)));
  }
  if (ctype === "BSON") {
    throw new Error("parquet bson not supported");
  }
  if (ctype === "INTERVAL") {
    throw new Error("parquet interval not supported");
  }
  if (ltype?.type === "GEOMETRY") {
    return data.map((v) => parsers.geometryFromBytes(v));
  }
  if (ltype?.type === "GEOGRAPHY") {
    return data.map((v) => parsers.geographyFromBytes(v));
  }
  if (ctype === "UTF8" || ltype?.type === "STRING" || utf8 && type === "BYTE_ARRAY") {
    return data.map((v) => parsers.stringFromBytes(v));
  }
  if (ctype === "UINT_64" || ltype?.type === "INTEGER" && ltype.bitWidth === 64 && !ltype.isSigned) {
    if (data instanceof BigInt64Array) {
      return new BigUint64Array(data.buffer, data.byteOffset, data.length);
    }
    const arr = new BigUint64Array(data.length);
    for (let i = 0; i < arr.length; i++)
      arr[i] = BigInt(data[i]);
    return arr;
  }
  if (ctype === "UINT_32" || ltype?.type === "INTEGER" && ltype.bitWidth === 32 && !ltype.isSigned) {
    if (data instanceof Int32Array) {
      return new Uint32Array(data.buffer, data.byteOffset, data.length);
    }
    const arr = new Uint32Array(data.length);
    for (let i = 0; i < arr.length; i++)
      arr[i] = data[i];
    return arr;
  }
  if (ltype?.type === "FLOAT16") {
    return Array.from(data).map(parseFloat16);
  }
  if (ltype?.type === "TIMESTAMP") {
    const { unit } = ltype;
    let parser = parsers.timestampFromMilliseconds;
    if (unit === "MICROS")
      parser = parsers.timestampFromMicroseconds;
    if (unit === "NANOS")
      parser = parsers.timestampFromNanoseconds;
    const arr = new Array(data.length);
    for (let i = 0; i < arr.length; i++) {
      arr[i] = parser(data[i]);
    }
    return arr;
  }
  return data;
}
__name(convert, "convert");
function parseDecimal(bytes) {
  if (!bytes.length)
    return 0;
  let value = 0n;
  for (const byte of bytes) {
    value = value * 256n + BigInt(byte);
  }
  const bits = bytes.length * 8;
  if (value >= 2n ** BigInt(bits - 1)) {
    value -= 2n ** BigInt(bits);
  }
  return Number(value);
}
__name(parseDecimal, "parseDecimal");
function parseInt96Nanos(value) {
  const days = (value >> 64n) - 2440588n;
  const nano = value & 0xffffffffffffffffn;
  return days * 86400000000000n + nano;
}
__name(parseInt96Nanos, "parseInt96Nanos");
function parseFloat16(bytes) {
  if (!bytes)
    return void 0;
  const int16 = bytes[1] << 8 | bytes[0];
  const sign = int16 >> 15 ? -1 : 1;
  const exp = int16 >> 10 & 31;
  const frac = int16 & 1023;
  if (exp === 0)
    return sign * 2 ** -14 * (frac / 1024);
  if (exp === 31)
    return frac ? NaN : sign * Infinity;
  return sign * 2 ** (exp - 15) * (1 + frac / 1024);
}
__name(parseFloat16, "parseFloat16");

// ../../node_modules/.pnpm/hyparquet@1.24.1/node_modules/hyparquet/src/schema.js
function schemaTree(schema, rootIndex, path) {
  const element = schema[rootIndex];
  const children = [];
  let count3 = 1;
  if (element.num_children) {
    while (children.length < element.num_children) {
      const childElement = schema[rootIndex + count3];
      const child = schemaTree(schema, rootIndex + count3, [...path, childElement.name]);
      count3 += child.count;
      children.push(child);
    }
  }
  return { count: count3, element, children, path };
}
__name(schemaTree, "schemaTree");
function getSchemaPath(schema, name) {
  let tree = schemaTree(schema, 0, []);
  const path = [tree];
  for (const part of name) {
    const child = tree.children.find((child2) => child2.element.name === part);
    if (!child)
      throw new Error(`parquet schema element not found: ${name}`);
    path.push(child);
    tree = child;
  }
  return path;
}
__name(getSchemaPath, "getSchemaPath");
function getPhysicalColumns(schemaTree2) {
  const columns = [];
  function traverse(node) {
    if (node.children.length) {
      for (const child of node.children) {
        traverse(child);
      }
    } else {
      columns.push(node.path.join("."));
    }
  }
  __name(traverse, "traverse");
  traverse(schemaTree2);
  return columns;
}
__name(getPhysicalColumns, "getPhysicalColumns");
function getMaxRepetitionLevel(schemaPath) {
  let maxLevel = 0;
  for (const { element } of schemaPath) {
    if (element.repetition_type === "REPEATED") {
      maxLevel++;
    }
  }
  return maxLevel;
}
__name(getMaxRepetitionLevel, "getMaxRepetitionLevel");
function getMaxDefinitionLevel(schemaPath) {
  let maxLevel = 0;
  for (const { element } of schemaPath.slice(1)) {
    if (element.repetition_type !== "REQUIRED") {
      maxLevel++;
    }
  }
  return maxLevel;
}
__name(getMaxDefinitionLevel, "getMaxDefinitionLevel");
function isListLike(schema) {
  if (!schema)
    return false;
  if (schema.element.converted_type !== "LIST")
    return false;
  if (schema.children.length > 1)
    return false;
  const firstChild = schema.children[0];
  if (firstChild.children.length > 1)
    return false;
  if (firstChild.element.repetition_type !== "REPEATED")
    return false;
  return true;
}
__name(isListLike, "isListLike");
function isMapLike(schema) {
  if (!schema)
    return false;
  if (schema.element.converted_type !== "MAP")
    return false;
  if (schema.children.length > 1)
    return false;
  const firstChild = schema.children[0];
  if (firstChild.children.length !== 2)
    return false;
  if (firstChild.element.repetition_type !== "REPEATED")
    return false;
  const keyChild = firstChild.children.find((child) => child.element.name === "key");
  if (keyChild?.element.repetition_type === "REPEATED")
    return false;
  const valueChild = firstChild.children.find((child) => child.element.name === "value");
  if (valueChild?.element.repetition_type === "REPEATED")
    return false;
  return true;
}
__name(isMapLike, "isMapLike");
function isFlatColumn(schemaPath) {
  if (schemaPath.length !== 2)
    return false;
  const [, column] = schemaPath;
  if (column.element.repetition_type === "REPEATED")
    return false;
  if (column.children.length)
    return false;
  return true;
}
__name(isFlatColumn, "isFlatColumn");

// ../../node_modules/.pnpm/hyparquet@1.24.1/node_modules/hyparquet/src/thrift.js
var CompactType = {
  STOP: 0,
  TRUE: 1,
  FALSE: 2,
  BYTE: 3,
  I16: 4,
  I32: 5,
  I64: 6,
  DOUBLE: 7,
  BINARY: 8,
  LIST: 9,
  SET: 10,
  MAP: 11,
  STRUCT: 12,
  UUID: 13
};
function deserializeTCompactProtocol(reader) {
  let lastFid = 0;
  const value = {};
  while (reader.offset < reader.view.byteLength) {
    const [type, fid, newLastFid] = readFieldBegin(reader, lastFid);
    lastFid = newLastFid;
    if (type === CompactType.STOP) {
      break;
    }
    value[`field_${fid}`] = readElement(reader, type);
  }
  return value;
}
__name(deserializeTCompactProtocol, "deserializeTCompactProtocol");
function readElement(reader, type) {
  switch (type) {
    case CompactType.TRUE:
      return true;
    case CompactType.FALSE:
      return false;
    case CompactType.BYTE:
      return reader.view.getInt8(reader.offset++);
    case CompactType.I16:
    case CompactType.I32:
      return readZigZag(reader);
    case CompactType.I64:
      return readZigZagBigInt(reader);
    case CompactType.DOUBLE: {
      const value = reader.view.getFloat64(reader.offset, true);
      reader.offset += 8;
      return value;
    }
    case CompactType.BINARY: {
      const stringLength = readVarInt(reader);
      const strBytes = new Uint8Array(reader.view.buffer, reader.view.byteOffset + reader.offset, stringLength);
      reader.offset += stringLength;
      return strBytes;
    }
    case CompactType.LIST: {
      const byte = reader.view.getUint8(reader.offset++);
      const elemType = byte & 15;
      let listSize = byte >> 4;
      if (listSize === 15) {
        listSize = readVarInt(reader);
      }
      const boolType = elemType === CompactType.TRUE || elemType === CompactType.FALSE;
      const values = new Array(listSize);
      for (let i = 0; i < listSize; i++) {
        values[i] = boolType ? readElement(reader, CompactType.BYTE) === 1 : readElement(reader, elemType);
      }
      return values;
    }
    case CompactType.STRUCT: {
      const structValues = {};
      let lastFid = 0;
      while (true) {
        const [fieldType, fid, newLastFid] = readFieldBegin(reader, lastFid);
        lastFid = newLastFid;
        if (fieldType === CompactType.STOP) {
          break;
        }
        structValues[`field_${fid}`] = readElement(reader, fieldType);
      }
      return structValues;
    }
    default:
      throw new Error(`thrift unhandled type: ${type}`);
  }
}
__name(readElement, "readElement");
function readVarInt(reader) {
  let result = 0;
  let shift = 0;
  while (true) {
    const byte = reader.view.getUint8(reader.offset++);
    result |= (byte & 127) << shift;
    if (!(byte & 128)) {
      return result;
    }
    shift += 7;
  }
}
__name(readVarInt, "readVarInt");
function readVarBigInt(reader) {
  let result = 0n;
  let shift = 0n;
  while (true) {
    const byte = reader.view.getUint8(reader.offset++);
    result |= BigInt(byte & 127) << shift;
    if (!(byte & 128)) {
      return result;
    }
    shift += 7n;
  }
}
__name(readVarBigInt, "readVarBigInt");
function readZigZag(reader) {
  const zigzag = readVarInt(reader);
  return zigzag >>> 1 ^ -(zigzag & 1);
}
__name(readZigZag, "readZigZag");
function readZigZagBigInt(reader) {
  const zigzag = readVarBigInt(reader);
  return zigzag >> 1n ^ -(zigzag & 1n);
}
__name(readZigZagBigInt, "readZigZagBigInt");
function readFieldBegin(reader, lastFid) {
  const byte = reader.view.getUint8(reader.offset++);
  const type = byte & 15;
  if (type === CompactType.STOP) {
    return [0, 0, lastFid];
  }
  const delta = byte >> 4;
  const fid = delta ? lastFid + delta : readZigZag(reader);
  return [type, fid, fid];
}
__name(readFieldBegin, "readFieldBegin");

// ../../node_modules/.pnpm/hyparquet@1.24.1/node_modules/hyparquet/src/geoparquet.js
function markGeoColumns(schema, key_value_metadata) {
  const columns = /* @__PURE__ */ new Map();
  const geo = key_value_metadata?.find(({ key }) => key === "geo")?.value;
  const decodedColumns = (geo && JSON.parse(geo)?.columns) ?? {};
  for (const [name, column] of Object.entries(decodedColumns)) {
    if (column.encoding !== "WKB") {
      continue;
    }
    const type = column.edges === "spherical" ? "GEOGRAPHY" : "GEOMETRY";
    const id = column.crs?.id ?? column.crs?.ids?.[0];
    const crs = id ? `${id.authority}:${id.code.toString()}` : void 0;
    columns.set(name, { type, crs });
  }
  for (let i = 1; i < schema.length; i++) {
    const element = schema[i];
    const { logical_type, name, num_children, repetition_type, type } = element;
    if (num_children) {
      i += num_children;
      continue;
    }
    if (type === "BYTE_ARRAY" && logical_type === void 0 && repetition_type !== "REPEATED") {
      element.logical_type = columns.get(name);
    }
  }
}
__name(markGeoColumns, "markGeoColumns");

// ../../node_modules/.pnpm/hyparquet@1.24.1/node_modules/hyparquet/src/metadata.js
var defaultInitialFetchSize = 1 << 19;
var decoder2 = new TextDecoder();
function decode(value) {
  return value && decoder2.decode(value);
}
__name(decode, "decode");
async function parquetMetadataAsync(asyncBuffer, { parsers, initialFetchSize = defaultInitialFetchSize, geoparquet = true } = {}) {
  if (!asyncBuffer || !(asyncBuffer.byteLength >= 0))
    throw new Error("parquet expected AsyncBuffer");
  const footerOffset = Math.max(0, asyncBuffer.byteLength - initialFetchSize);
  const footerBuffer = await asyncBuffer.slice(footerOffset, asyncBuffer.byteLength);
  const footerView = new DataView(footerBuffer);
  if (footerView.getUint32(footerBuffer.byteLength - 4, true) !== 827474256) {
    throw new Error("parquet file invalid (footer != PAR1)");
  }
  const metadataLength = footerView.getUint32(footerBuffer.byteLength - 8, true);
  if (metadataLength > asyncBuffer.byteLength - 8) {
    throw new Error(`parquet metadata length ${metadataLength} exceeds available buffer ${asyncBuffer.byteLength - 8}`);
  }
  if (metadataLength + 8 > initialFetchSize) {
    const metadataOffset = asyncBuffer.byteLength - metadataLength - 8;
    const metadataBuffer = await asyncBuffer.slice(metadataOffset, footerOffset);
    const combinedBuffer = new ArrayBuffer(metadataLength + 8);
    const combinedView = new Uint8Array(combinedBuffer);
    combinedView.set(new Uint8Array(metadataBuffer));
    combinedView.set(new Uint8Array(footerBuffer), footerOffset - metadataOffset);
    return parquetMetadata(combinedBuffer, { parsers, geoparquet });
  } else {
    return parquetMetadata(footerBuffer, { parsers, geoparquet });
  }
}
__name(parquetMetadataAsync, "parquetMetadataAsync");
function parquetMetadata(arrayBuffer, { parsers, geoparquet = true } = {}) {
  if (!(arrayBuffer instanceof ArrayBuffer))
    throw new Error("parquet expected ArrayBuffer");
  const view = new DataView(arrayBuffer);
  parsers = { ...DEFAULT_PARSERS, ...parsers };
  if (view.byteLength < 8) {
    throw new Error("parquet file is too short");
  }
  if (view.getUint32(view.byteLength - 4, true) !== 827474256) {
    throw new Error("parquet file invalid (footer != PAR1)");
  }
  const metadataLengthOffset = view.byteLength - 8;
  const metadataLength = view.getUint32(metadataLengthOffset, true);
  if (metadataLength > view.byteLength - 8) {
    throw new Error(`parquet metadata length ${metadataLength} exceeds available buffer ${view.byteLength - 8}`);
  }
  const metadataOffset = metadataLengthOffset - metadataLength;
  const reader = { view, offset: metadataOffset };
  const metadata = deserializeTCompactProtocol(reader);
  const version2 = metadata.field_1;
  const schema = metadata.field_2.map((field) => ({
    type: ParquetTypes[field.field_1],
    type_length: field.field_2,
    repetition_type: FieldRepetitionTypes[field.field_3],
    name: decode(field.field_4),
    num_children: field.field_5,
    converted_type: ConvertedTypes[field.field_6],
    scale: field.field_7,
    precision: field.field_8,
    field_id: field.field_9,
    logical_type: logicalType(field.field_10)
  }));
  const columnSchema = schema.filter((e) => e.type);
  const num_rows = metadata.field_3;
  const row_groups = metadata.field_4.map((rowGroup) => ({
    columns: rowGroup.field_1.map((column, columnIndex) => ({
      file_path: decode(column.field_1),
      file_offset: column.field_2,
      meta_data: column.field_3 && {
        type: ParquetTypes[column.field_3.field_1],
        encodings: column.field_3.field_2?.map((e) => Encodings[e]),
        path_in_schema: column.field_3.field_3.map(decode),
        codec: CompressionCodecs[column.field_3.field_4],
        num_values: column.field_3.field_5,
        total_uncompressed_size: column.field_3.field_6,
        total_compressed_size: column.field_3.field_7,
        key_value_metadata: column.field_3.field_8?.map((kv) => ({
          key: decode(kv.field_1),
          value: decode(kv.field_2)
        })),
        data_page_offset: column.field_3.field_9,
        index_page_offset: column.field_3.field_10,
        dictionary_page_offset: column.field_3.field_11,
        statistics: convertStats(column.field_3.field_12, columnSchema[columnIndex], parsers),
        encoding_stats: column.field_3.field_13?.map((encodingStat) => ({
          page_type: PageTypes[encodingStat.field_1],
          encoding: Encodings[encodingStat.field_2],
          count: encodingStat.field_3
        })),
        bloom_filter_offset: column.field_3.field_14,
        bloom_filter_length: column.field_3.field_15,
        size_statistics: column.field_3.field_16 && {
          unencoded_byte_array_data_bytes: column.field_3.field_16.field_1,
          repetition_level_histogram: column.field_3.field_16.field_2,
          definition_level_histogram: column.field_3.field_16.field_3
        },
        geospatial_statistics: column.field_3.field_17 && {
          bbox: column.field_3.field_17.field_1 && {
            xmin: column.field_3.field_17.field_1.field_1,
            xmax: column.field_3.field_17.field_1.field_2,
            ymin: column.field_3.field_17.field_1.field_3,
            ymax: column.field_3.field_17.field_1.field_4,
            zmin: column.field_3.field_17.field_1.field_5,
            zmax: column.field_3.field_17.field_1.field_6,
            mmin: column.field_3.field_17.field_1.field_7,
            mmax: column.field_3.field_17.field_1.field_8
          },
          geospatial_types: column.field_3.field_17.field_2
        }
      },
      offset_index_offset: column.field_4,
      offset_index_length: column.field_5,
      column_index_offset: column.field_6,
      column_index_length: column.field_7,
      crypto_metadata: column.field_8,
      encrypted_column_metadata: column.field_9
    })),
    total_byte_size: rowGroup.field_2,
    num_rows: rowGroup.field_3,
    sorting_columns: rowGroup.field_4?.map((sortingColumn) => ({
      column_idx: sortingColumn.field_1,
      descending: sortingColumn.field_2,
      nulls_first: sortingColumn.field_3
    })),
    file_offset: rowGroup.field_5,
    total_compressed_size: rowGroup.field_6,
    ordinal: rowGroup.field_7
  }));
  const key_value_metadata = metadata.field_5?.map((kv) => ({
    key: decode(kv.field_1),
    value: decode(kv.field_2)
  }));
  const created_by = decode(metadata.field_6);
  if (geoparquet) {
    markGeoColumns(schema, key_value_metadata);
  }
  return {
    version: version2,
    schema,
    num_rows,
    row_groups,
    key_value_metadata,
    created_by,
    metadata_length: metadataLength
  };
}
__name(parquetMetadata, "parquetMetadata");
function parquetSchema({ schema }) {
  return getSchemaPath(schema, [])[0];
}
__name(parquetSchema, "parquetSchema");
function logicalType(logicalType2) {
  if (logicalType2?.field_1)
    return { type: "STRING" };
  if (logicalType2?.field_2)
    return { type: "MAP" };
  if (logicalType2?.field_3)
    return { type: "LIST" };
  if (logicalType2?.field_4)
    return { type: "ENUM" };
  if (logicalType2?.field_5)
    return {
      type: "DECIMAL",
      scale: logicalType2.field_5.field_1,
      precision: logicalType2.field_5.field_2
    };
  if (logicalType2?.field_6)
    return { type: "DATE" };
  if (logicalType2?.field_7)
    return {
      type: "TIME",
      isAdjustedToUTC: logicalType2.field_7.field_1,
      unit: timeUnit(logicalType2.field_7.field_2)
    };
  if (logicalType2?.field_8)
    return {
      type: "TIMESTAMP",
      isAdjustedToUTC: logicalType2.field_8.field_1,
      unit: timeUnit(logicalType2.field_8.field_2)
    };
  if (logicalType2?.field_10)
    return {
      type: "INTEGER",
      bitWidth: logicalType2.field_10.field_1,
      isSigned: logicalType2.field_10.field_2
    };
  if (logicalType2?.field_11)
    return { type: "NULL" };
  if (logicalType2?.field_12)
    return { type: "JSON" };
  if (logicalType2?.field_13)
    return { type: "BSON" };
  if (logicalType2?.field_14)
    return { type: "UUID" };
  if (logicalType2?.field_15)
    return { type: "FLOAT16" };
  if (logicalType2?.field_16)
    return {
      type: "VARIANT",
      specification_version: logicalType2.field_16.field_1
    };
  if (logicalType2?.field_17)
    return {
      type: "GEOMETRY",
      crs: decode(logicalType2.field_17.field_1)
    };
  if (logicalType2?.field_18)
    return {
      type: "GEOGRAPHY",
      crs: decode(logicalType2.field_18.field_1),
      algorithm: EdgeInterpolationAlgorithms[logicalType2.field_18.field_2]
    };
  return logicalType2;
}
__name(logicalType, "logicalType");
function timeUnit(unit) {
  if (unit.field_1)
    return "MILLIS";
  if (unit.field_2)
    return "MICROS";
  if (unit.field_3)
    return "NANOS";
  throw new Error("parquet time unit required");
}
__name(timeUnit, "timeUnit");
function convertStats(stats, schema, parsers) {
  return stats && {
    max: convertMetadata(stats.field_1, schema, parsers),
    min: convertMetadata(stats.field_2, schema, parsers),
    null_count: stats.field_3,
    distinct_count: stats.field_4,
    max_value: convertMetadata(stats.field_5, schema, parsers),
    min_value: convertMetadata(stats.field_6, schema, parsers),
    is_max_value_exact: stats.field_7,
    is_min_value_exact: stats.field_8
  };
}
__name(convertStats, "convertStats");
function convertMetadata(value, schema, parsers) {
  const { type, converted_type, logical_type } = schema;
  if (value === void 0)
    return value;
  if (type === "BOOLEAN")
    return value[0] === 1;
  if (type === "BYTE_ARRAY")
    return parsers.stringFromBytes(value);
  const view = new DataView(value.buffer, value.byteOffset, value.byteLength);
  if (type === "FLOAT" && view.byteLength === 4)
    return view.getFloat32(0, true);
  if (type === "DOUBLE" && view.byteLength === 8)
    return view.getFloat64(0, true);
  if (type === "INT32" && converted_type === "DATE")
    return parsers.dateFromDays(view.getInt32(0, true));
  if (type === "INT64" && converted_type === "TIMESTAMP_MILLIS")
    return parsers.timestampFromMilliseconds(view.getBigInt64(0, true));
  if (type === "INT64" && converted_type === "TIMESTAMP_MICROS")
    return parsers.timestampFromMicroseconds(view.getBigInt64(0, true));
  if (type === "INT64" && logical_type?.type === "TIMESTAMP" && logical_type?.unit === "NANOS")
    return parsers.timestampFromNanoseconds(view.getBigInt64(0, true));
  if (type === "INT64" && logical_type?.type === "TIMESTAMP" && logical_type?.unit === "MICROS")
    return parsers.timestampFromMicroseconds(view.getBigInt64(0, true));
  if (type === "INT64" && logical_type?.type === "TIMESTAMP")
    return parsers.timestampFromMilliseconds(view.getBigInt64(0, true));
  if (type === "INT32" && view.byteLength === 4)
    return view.getInt32(0, true);
  if (type === "INT64" && view.byteLength === 8)
    return view.getBigInt64(0, true);
  if (converted_type === "DECIMAL")
    return parseDecimal(value) * 10 ** -(schema.scale || 0);
  if (logical_type?.type === "FLOAT16")
    return parseFloat16(value);
  if (type === "FIXED_LEN_BYTE_ARRAY")
    return value;
  return value;
}
__name(convertMetadata, "convertMetadata");

// ../../node_modules/.pnpm/hyparquet@1.24.1/node_modules/hyparquet/src/indexes.js
function readOffsetIndex(reader) {
  const thrift = deserializeTCompactProtocol(reader);
  return {
    page_locations: thrift.field_1.map(pageLocation),
    unencoded_byte_array_data_bytes: thrift.field_2
  };
}
__name(readOffsetIndex, "readOffsetIndex");
function pageLocation(loc) {
  return {
    offset: loc.field_1,
    compressed_page_size: loc.field_2,
    first_row_index: loc.field_3
  };
}
__name(pageLocation, "pageLocation");

// ../../node_modules/.pnpm/hyparquet@1.24.1/node_modules/hyparquet/src/utils.js
function concat(aaa, bbb) {
  const chunk = 1e4;
  for (let i = 0; i < bbb.length; i += chunk) {
    aaa.push(...bbb.slice(i, i + chunk));
  }
}
__name(concat, "concat");
function equals(a, b, strict = true) {
  if (strict ? a === b : a == b)
    return true;
  if (a instanceof Uint8Array && b instanceof Uint8Array)
    return equals(Array.from(a), Array.from(b), strict);
  if (!a || !b || typeof a !== typeof b)
    return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length)
      return false;
    for (let i = 0; i < a.length; i++) {
      if (!equals(a[i], b[i], strict))
        return false;
    }
    return true;
  }
  if (typeof a !== "object")
    return false;
  const aKeys = Object.keys(a);
  if (aKeys.length !== Object.keys(b).length)
    return false;
  for (const k of aKeys) {
    if (!equals(a[k], b[k], strict))
      return false;
  }
  return true;
}
__name(equals, "equals");
function flatten(chunks) {
  if (!chunks)
    return [];
  if (chunks.length === 1)
    return chunks[0];
  const output = [];
  for (const chunk of chunks) {
    concat(output, chunk);
  }
  return output;
}
__name(flatten, "flatten");

// ../../node_modules/.pnpm/hyparquet@1.24.1/node_modules/hyparquet/src/filter.js
function columnsNeededForFilter(filter) {
  if (!filter)
    return [];
  const columns = [];
  if ("$and" in filter && Array.isArray(filter.$and)) {
    columns.push(...filter.$and.flatMap(columnsNeededForFilter));
  } else if ("$or" in filter && Array.isArray(filter.$or)) {
    columns.push(...filter.$or.flatMap(columnsNeededForFilter));
  } else if ("$nor" in filter && Array.isArray(filter.$nor)) {
    columns.push(...filter.$nor.flatMap(columnsNeededForFilter));
  } else {
    columns.push(...Object.keys(filter));
  }
  return columns;
}
__name(columnsNeededForFilter, "columnsNeededForFilter");
function matchFilter(record, filter, strict = true) {
  if ("$and" in filter && Array.isArray(filter.$and)) {
    return filter.$and.every((subQuery) => matchFilter(record, subQuery, strict));
  }
  if ("$or" in filter && Array.isArray(filter.$or)) {
    return filter.$or.some((subQuery) => matchFilter(record, subQuery, strict));
  }
  if ("$nor" in filter && Array.isArray(filter.$nor)) {
    return !filter.$nor.some((subQuery) => matchFilter(record, subQuery, strict));
  }
  return Object.entries(filter).every(([field, condition]) => {
    const value = record[field];
    if (typeof condition !== "object" || condition === null || Array.isArray(condition)) {
      return equals(value, condition, strict);
    }
    return Object.entries(condition || {}).every(([operator, target]) => {
      if (operator === "$gt")
        return value > target;
      if (operator === "$gte")
        return value >= target;
      if (operator === "$lt")
        return value < target;
      if (operator === "$lte")
        return value <= target;
      if (operator === "$eq")
        return equals(value, target, strict);
      if (operator === "$ne")
        return !equals(value, target, strict);
      if (operator === "$in")
        return Array.isArray(target) && target.includes(value);
      if (operator === "$nin")
        return Array.isArray(target) && !target.includes(value);
      if (operator === "$not")
        return !matchFilter({ [field]: value }, { [field]: target }, strict);
      return true;
    });
  });
}
__name(matchFilter, "matchFilter");
function canSkipRowGroup({ rowGroup, physicalColumns, filter, strict = true }) {
  if (!filter)
    return false;
  if ("$and" in filter && Array.isArray(filter.$and)) {
    return filter.$and.some((subFilter) => canSkipRowGroup({ rowGroup, physicalColumns, filter: subFilter, strict }));
  }
  if ("$or" in filter && Array.isArray(filter.$or)) {
    return filter.$or.every((subFilter) => canSkipRowGroup({ rowGroup, physicalColumns, filter: subFilter, strict }));
  }
  if ("$nor" in filter && Array.isArray(filter.$nor)) {
    return false;
  }
  for (const [field, condition] of Object.entries(filter)) {
    const columnIndex = physicalColumns.indexOf(field);
    if (columnIndex === -1)
      continue;
    const stats = rowGroup.columns[columnIndex].meta_data?.statistics;
    if (!stats)
      continue;
    const { min, max, min_value, max_value } = stats;
    const minVal = min_value !== void 0 ? min_value : min;
    const maxVal = max_value !== void 0 ? max_value : max;
    if (minVal === void 0 || maxVal === void 0)
      continue;
    for (const [operator, target] of Object.entries(condition || {})) {
      if (operator === "$gt" && maxVal <= target)
        return true;
      if (operator === "$gte" && maxVal < target)
        return true;
      if (operator === "$lt" && minVal >= target)
        return true;
      if (operator === "$lte" && minVal > target)
        return true;
      if (operator === "$eq" && (target < minVal || target > maxVal))
        return true;
      if (operator === "$ne" && equals(minVal, maxVal, strict) && equals(minVal, target, strict))
        return true;
      if (operator === "$in" && Array.isArray(target) && target.every((v) => v < minVal || v > maxVal))
        return true;
      if (operator === "$nin" && Array.isArray(target) && equals(minVal, maxVal, strict) && target.includes(minVal))
        return true;
    }
  }
  return false;
}
__name(canSkipRowGroup, "canSkipRowGroup");

// ../../node_modules/.pnpm/hyparquet@1.24.1/node_modules/hyparquet/src/plan.js
var runLimit = 1 << 21;
function parquetPlan({ metadata, rowStart = 0, rowEnd = Infinity, columns, filter, filterStrict = true, useOffsetIndex = false }) {
  if (!metadata)
    throw new Error("parquetPlan requires metadata");
  const groups = [];
  const fetches = [];
  const indexes = [];
  const physicalColumns = getPhysicalColumns(parquetSchema(metadata));
  let groupStart = 0;
  for (const rowGroup of metadata.row_groups) {
    const groupRows = Number(rowGroup.num_rows);
    const groupEnd3 = groupStart + groupRows;
    if (groupRows > 0 && groupEnd3 > rowStart && groupStart < rowEnd && !canSkipRowGroup({ rowGroup, physicalColumns, filter, strict: filterStrict })) {
      const chunks = [];
      let groupStartByte = Infinity;
      let groupEndByte = -Infinity;
      for (const chunk of rowGroup.columns) {
        const meta = chunk.meta_data;
        if (chunk.file_path)
          throw new Error("parquet file_path not supported");
        if (!meta)
          throw new Error("parquet column metadata is undefined");
        if (!columns || columns.includes(meta.path_in_schema[0])) {
          const columnOffset = meta.dictionary_page_offset || meta.data_page_offset;
          const startByte = Number(columnOffset);
          const endByte = Number(columnOffset + meta.total_compressed_size);
          if (startByte < groupStartByte)
            groupStartByte = startByte;
          if (endByte > groupEndByte)
            groupEndByte = endByte;
          if (useOffsetIndex && chunk.offset_index_offset && chunk.offset_index_length) {
            const offsetIndexStart = Number(chunk.offset_index_offset);
            chunks.push({
              columnMetadata: meta,
              offsetIndex: {
                startByte: offsetIndexStart,
                endByte: offsetIndexStart + chunk.offset_index_length
              },
              bounds: { startByte, endByte }
            });
          } else {
            chunks.push({
              columnMetadata: meta,
              range: { startByte, endByte }
            });
          }
        }
      }
      const selectStart = Math.max(rowStart - groupStart, 0);
      const selectEnd = Math.min(rowEnd - groupStart, groupRows);
      groups.push({ chunks, rowGroup, groupStart, groupRows, selectStart, selectEnd });
      let run;
      for (const chunk of chunks) {
        if ("offsetIndex" in chunk) {
          indexes.push(chunk.offsetIndex);
        } else {
          const { range } = chunk;
          if (columns) {
            fetches.push(range);
          } else if (run && range.endByte - run.startByte <= runLimit) {
            run.endByte = range.endByte;
          } else {
            if (run)
              fetches.push(run);
            run = { ...range };
          }
        }
      }
      if (run)
        fetches.push(run);
    }
    groupStart = groupEnd3;
  }
  if (!isFinite(rowEnd))
    rowEnd = groupStart;
  fetches.push(...indexes);
  return { metadata, rowStart, rowEnd, columns, fetches, groups };
}
__name(parquetPlan, "parquetPlan");
function prefetchAsyncBuffer(file, { fetches }) {
  const promises = fetches.map(({ startByte, endByte }) => file.slice(startByte, endByte));
  return {
    byteLength: file.byteLength,
    slice(start, end = file.byteLength) {
      const index = fetches.findIndex(({ startByte, endByte }) => startByte <= start && end <= endByte);
      if (index < 0) {
        return file.slice(start, end);
      }
      if (fetches[index].startByte !== start || fetches[index].endByte !== end) {
        const startOffset = start - fetches[index].startByte;
        const endOffset = end - fetches[index].startByte;
        if (promises[index] instanceof Promise) {
          return promises[index].then((buffer) => buffer.slice(startOffset, endOffset));
        } else {
          return promises[index].slice(startOffset, endOffset);
        }
      } else {
        return promises[index];
      }
    }
  };
}
__name(prefetchAsyncBuffer, "prefetchAsyncBuffer");

// ../../node_modules/.pnpm/hyparquet@1.24.1/node_modules/hyparquet/src/variant.js
var decoder3 = new TextDecoder();
var metadataCache = /* @__PURE__ */ new WeakMap();
function decodeVariantColumn(value, parsers = DEFAULT_PARSERS) {
  if (Array.isArray(value)) {
    return value.map((entry) => decodeVariantColumn(entry, parsers));
  }
  if (typeof value !== "object")
    return value;
  if ("metadata" in value) {
    const metadata = parseVariantMetadata(value.metadata);
    const shreddedFields = value.typed_value && decodeTypedValue(value.typed_value, metadata, parsers);
    const binaryValue = value.value && readVariant(makeReader(value.value), metadata, parsers);
    if (shreddedFields && binaryValue) {
      return { ...binaryValue, ...shreddedFields };
    }
    return shreddedFields ?? binaryValue;
  }
  return value;
}
__name(decodeVariantColumn, "decodeVariantColumn");
function decodeTypedValue(typedValue, metadata, parsers) {
  if (typedValue && typeof typedValue === "object" && !Array.isArray(typedValue) && !(typedValue instanceof Uint8Array)) {
    if ("typed_value" in typedValue) {
      return decodeTypedValue(typedValue.typed_value, metadata, parsers);
    }
    if ("value" in typedValue && typedValue.value instanceof Uint8Array) {
      return readVariant(makeReader(typedValue.value), metadata, parsers);
    }
    const result = {};
    for (const [key, field] of Object.entries(typedValue)) {
      result[key] = decodeTypedValue(field, metadata, parsers);
    }
    return result;
  }
  if (typedValue instanceof Uint8Array) {
    return readVariant(makeReader(typedValue), metadata, parsers);
  }
  if (Array.isArray(typedValue)) {
    return typedValue.map((element) => decodeTypedValue(element, metadata, parsers));
  }
  return typedValue;
}
__name(decodeTypedValue, "decodeTypedValue");
function makeReader(bytes) {
  return { view: new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), offset: 0 };
}
__name(makeReader, "makeReader");
function parseVariantMetadata(bytes) {
  let bufferCache = metadataCache.get(bytes.buffer);
  if (!bufferCache) {
    bufferCache = /* @__PURE__ */ new Map();
    metadataCache.set(bytes.buffer, bufferCache);
  }
  const key = `${bytes.byteOffset}:${bytes.byteLength}`;
  const cached = bufferCache.get(key);
  if (cached)
    return cached;
  const reader = makeReader(bytes);
  const header = reader.view.getUint8(reader.offset++);
  const version2 = header & 15;
  if (version2 !== 1)
    throw new Error(`parquet unsupported variant metadata version: ${version2}`);
  const sorted = (header >> 4 & 1) === 1;
  const offsetSize = (header >> 6 & 3) + 1;
  const dictionarySize = readUnsigned(reader, offsetSize);
  const offsets = new Array(dictionarySize + 1);
  for (let i = 0; i < offsets.length; i++) {
    offsets[i] = readUnsigned(reader, offsetSize);
  }
  const base = reader.offset;
  const dictionary = new Array(dictionarySize);
  for (let i = 0; i < dictionarySize; i++) {
    const start = offsets[i];
    const end = offsets[i + 1];
    const strBytes = new Uint8Array(bytes.buffer, bytes.byteOffset + base + start, end - start);
    dictionary[i] = decoder3.decode(strBytes);
  }
  const metadata = { dictionary, sorted };
  bufferCache.set(key, metadata);
  return metadata;
}
__name(parseVariantMetadata, "parseVariantMetadata");
function readUnsigned(reader, byteWidth2) {
  let value = 0;
  for (let i = 0; i < byteWidth2; i++) {
    value |= reader.view.getUint8(reader.offset + i) << i * 8;
  }
  reader.offset += byteWidth2;
  return value;
}
__name(readUnsigned, "readUnsigned");
function readVariant(reader, metadata, parsers) {
  const typeByte = reader.view.getUint8(reader.offset++);
  const basicType = typeByte & 3;
  const header = typeByte >> 2;
  if (basicType === 0)
    return readVariantPrimitive(reader, header, parsers);
  if (basicType === 2)
    return readVariantObject(reader, header, metadata, parsers);
  if (basicType === 3)
    return readVariantArray(reader, header, metadata, parsers);
  const bytes = new Uint8Array(reader.view.buffer, reader.view.byteOffset + reader.offset, header);
  reader.offset += header;
  return decoder3.decode(bytes);
}
__name(readVariant, "readVariant");
function readVariantPrimitive(reader, typeId, parsers) {
  switch (typeId) {
    case 0:
      return null;
    case 1:
      return true;
    case 2:
      return false;
    case 3: {
      const value = reader.view.getInt8(reader.offset);
      reader.offset += 1;
      return value;
    }
    case 4: {
      const value = reader.view.getInt16(reader.offset, true);
      reader.offset += 2;
      return value;
    }
    case 5: {
      const value = reader.view.getInt32(reader.offset, true);
      reader.offset += 4;
      return value;
    }
    case 6: {
      const value = reader.view.getBigInt64(reader.offset, true);
      reader.offset += 8;
      return value;
    }
    case 7: {
      const value = reader.view.getFloat64(reader.offset, true);
      reader.offset += 8;
      return value;
    }
    case 8:
      return readVariantDecimal(reader, 4);
    case 9:
      return readVariantDecimal(reader, 8);
    case 10:
      return readVariantDecimal(reader, 16);
    case 11: {
      const value = reader.view.getInt32(reader.offset, true);
      reader.offset += 4;
      return parsers.dateFromDays(value);
    }
    case 12:
    case 13: {
      const value = reader.view.getBigInt64(reader.offset, true);
      reader.offset += 8;
      return parsers.timestampFromMicroseconds(value);
    }
    case 14: {
      const value = reader.view.getFloat32(reader.offset, true);
      reader.offset += 4;
      return value;
    }
    case 15:
      return readVariantBinary(reader);
    case 16: {
      const bytes = readVariantBinary(reader);
      return decoder3.decode(bytes);
    }
    case 17: {
      const value = reader.view.getBigInt64(reader.offset, true);
      reader.offset += 8;
      return value;
    }
    case 18:
    case 19: {
      const value = reader.view.getBigInt64(reader.offset, true);
      reader.offset += 8;
      return parsers.timestampFromNanoseconds(value);
    }
    case 20: {
      const bytes = new Uint8Array(reader.view.buffer, reader.view.byteOffset + reader.offset, 16);
      reader.offset += 16;
      const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
      return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    }
    default:
      throw new Error(`parquet unsupported variant primitive type: ${typeId}`);
  }
}
__name(readVariantPrimitive, "readVariantPrimitive");
function readVariantObject(reader, header, metadata, parsers) {
  const offsetWidth = (header & 3) + 1;
  const idWidth = (header >> 2 & 3) + 1;
  const isLarge = header >> 4 & 1;
  const numElements = isLarge ? readUnsigned(reader, 4) : reader.view.getUint8(reader.offset++);
  const fieldIds = new Array(numElements);
  for (let i = 0; i < numElements; i++) {
    fieldIds[i] = readUnsigned(reader, idWidth);
  }
  const offsets = new Array(numElements + 1);
  for (let i = 0; i < offsets.length; i++) {
    offsets[i] = readUnsigned(reader, offsetWidth);
  }
  const out = {};
  for (let i = 0; i < numElements; i++) {
    const key = metadata.dictionary[fieldIds[i]];
    const valueReader = {
      view: reader.view,
      offset: reader.offset + offsets[i]
    };
    out[key] = readVariant(valueReader, metadata, parsers);
  }
  reader.offset += offsets[offsets.length - 1];
  return out;
}
__name(readVariantObject, "readVariantObject");
function readVariantArray(reader, header, metadata, parsers) {
  const fieldOffsetSize = header & 3;
  const isLarge = header >> 2 & 1;
  const offsetWidth = fieldOffsetSize + 1;
  const numElements = readUnsigned(reader, isLarge ? 4 : 1);
  const offsets = new Array(numElements + 1);
  for (let i = 0; i < offsets.length; i++) {
    offsets[i] = readUnsigned(reader, offsetWidth);
  }
  const valuesStart = reader.offset;
  const result = new Array(numElements);
  for (let i = 0; i < numElements; i++) {
    const valueReader = {
      view: reader.view,
      offset: valuesStart + offsets[i]
    };
    result[i] = readVariant(valueReader, metadata, parsers);
  }
  reader.offset = valuesStart + offsets[offsets.length - 1];
  return result;
}
__name(readVariantArray, "readVariantArray");
function readVariantDecimal(reader, width) {
  const scale = reader.view.getUint8(reader.offset);
  reader.offset += 1;
  let unscaled;
  if (width === 4) {
    unscaled = BigInt(reader.view.getInt32(reader.offset, true));
    reader.offset += 4;
  } else if (width === 8) {
    unscaled = reader.view.getBigInt64(reader.offset, true);
    reader.offset += 8;
  } else {
    const low = reader.view.getBigUint64(reader.offset, true);
    const high = reader.view.getBigInt64(reader.offset + 8, true);
    unscaled = high << 64n | low;
    reader.offset += 16;
  }
  return Number(unscaled) * 10 ** -scale;
}
__name(readVariantDecimal, "readVariantDecimal");
function readVariantBinary(reader) {
  const length = reader.view.getUint32(reader.offset, true);
  reader.offset += 4;
  const bytes = new Uint8Array(reader.view.buffer, reader.view.byteOffset + reader.offset, length);
  reader.offset += length;
  return bytes;
}
__name(readVariantBinary, "readVariantBinary");

// ../../node_modules/.pnpm/hyparquet@1.24.1/node_modules/hyparquet/src/assemble.js
function assembleLists(output, definitionLevels, repetitionLevels, values, schemaPath) {
  const maxDefinitionLevel = getMaxDefinitionLevel(schemaPath);
  if (!definitionLevels?.length && !repetitionLevels.length) {
    if (!maxDefinitionLevel || !values.length)
      return values;
    definitionLevels = new Array(values.length).fill(maxDefinitionLevel);
  }
  const n = definitionLevels?.length || repetitionLevels.length;
  const repetitionPath = schemaPath.map(({ element }) => element.repetition_type);
  let valueIndex = 0;
  const containerStack = [output];
  let currentContainer = output;
  let currentDepth = 0;
  let currentDefLevel = 0;
  let currentRepLevel = 0;
  if (repetitionLevels[0]) {
    while (currentDepth < repetitionPath.length - 2 && currentRepLevel < repetitionLevels[0]) {
      currentDepth++;
      if (repetitionPath[currentDepth] !== "REQUIRED") {
        currentContainer = currentContainer.at(-1);
        containerStack.push(currentContainer);
        currentDefLevel++;
      }
      if (repetitionPath[currentDepth] === "REPEATED")
        currentRepLevel++;
    }
  }
  for (let i = 0; i < n; i++) {
    const def = definitionLevels?.length ? definitionLevels[i] : maxDefinitionLevel;
    const rep = repetitionLevels[i];
    while (currentDepth && (rep < currentRepLevel || repetitionPath[currentDepth] !== "REPEATED")) {
      if (repetitionPath[currentDepth] !== "REQUIRED") {
        containerStack.pop();
        currentDefLevel--;
      }
      if (repetitionPath[currentDepth] === "REPEATED")
        currentRepLevel--;
      currentDepth--;
    }
    currentContainer = containerStack.at(-1);
    while ((currentDepth < repetitionPath.length - 2 || repetitionPath[currentDepth + 1] === "REPEATED") && (currentDefLevel < def || repetitionPath[currentDepth + 1] === "REQUIRED")) {
      currentDepth++;
      if (repetitionPath[currentDepth] !== "REQUIRED") {
        const newList = [];
        currentContainer.push(newList);
        currentContainer = newList;
        containerStack.push(newList);
        currentDefLevel++;
      }
      if (repetitionPath[currentDepth] === "REPEATED")
        currentRepLevel++;
    }
    if (def === maxDefinitionLevel) {
      currentContainer.push(values[valueIndex++]);
    } else if (currentDepth === repetitionPath.length - 2) {
      currentContainer.push(null);
    } else {
      currentContainer.push([]);
    }
  }
  if (!output.length) {
    for (let i = 0; i < maxDefinitionLevel; i++) {
      const newList = [];
      currentContainer.push(newList);
      currentContainer = newList;
    }
  }
  return output;
}
__name(assembleLists, "assembleLists");
function assembleNested(subcolumnData, schema, parsers, depth = 0) {
  const path = schema.path.join(".");
  const optional = schema.element.repetition_type === "OPTIONAL";
  const nextDepth = optional ? depth + 1 : depth;
  if (isListLike(schema)) {
    let sublist = schema.children[0];
    let subDepth = nextDepth;
    if (sublist.children.length === 1) {
      sublist = sublist.children[0];
      subDepth++;
    }
    assembleNested(subcolumnData, sublist, parsers, subDepth);
    const subcolumn = sublist.path.join(".");
    const values = subcolumnData.get(subcolumn);
    if (!values)
      throw new Error("parquet list column missing values");
    if (optional)
      flattenAtDepth(values, depth);
    subcolumnData.set(path, values);
    subcolumnData.delete(subcolumn);
    return;
  }
  if (isMapLike(schema)) {
    const mapName = schema.children[0].element.name;
    assembleNested(subcolumnData, schema.children[0].children[0], parsers, nextDepth + 1);
    assembleNested(subcolumnData, schema.children[0].children[1], parsers, nextDepth + 1);
    const keys = subcolumnData.get(`${path}.${mapName}.key`);
    const values = subcolumnData.get(`${path}.${mapName}.value`);
    if (!keys)
      throw new Error("parquet map column missing keys");
    if (!values)
      throw new Error("parquet map column missing values");
    if (keys.length !== values.length) {
      throw new Error("parquet map column key/value length mismatch");
    }
    const out = assembleMaps(keys, values, nextDepth);
    if (optional)
      flattenAtDepth(out, depth);
    subcolumnData.delete(`${path}.${mapName}.key`);
    subcolumnData.delete(`${path}.${mapName}.value`);
    subcolumnData.set(path, out);
    return;
  }
  if (schema.children.length) {
    const invertDepth = schema.element.repetition_type === "REQUIRED" ? depth : depth + 1;
    const struct = {};
    for (const child of schema.children) {
      assembleNested(subcolumnData, child, parsers, invertDepth);
      const childData = subcolumnData.get(child.path.join("."));
      if (!childData)
        throw new Error("parquet struct missing child data");
      struct[child.element.name] = childData;
    }
    for (const child of schema.children) {
      subcolumnData.delete(child.path.join("."));
    }
    let inverted = invertStruct(struct, invertDepth);
    if (schema.element.logical_type?.type === "VARIANT") {
      inverted = decodeVariantColumn(inverted, parsers);
    }
    if (optional)
      flattenAtDepth(inverted, depth);
    subcolumnData.set(path, inverted);
  }
}
__name(assembleNested, "assembleNested");
function flattenAtDepth(arr, depth) {
  for (let i = 0; i < arr.length; i++) {
    if (depth) {
      flattenAtDepth(arr[i], depth - 1);
    } else {
      arr[i] = arr[i][0];
    }
  }
}
__name(flattenAtDepth, "flattenAtDepth");
function assembleMaps(keys, values, depth) {
  const out = [];
  for (let i = 0; i < keys.length; i++) {
    if (depth) {
      out.push(assembleMaps(keys[i], values[i], depth - 1));
    } else {
      if (keys[i]) {
        const obj = {};
        for (let j = 0; j < keys[i].length; j++) {
          const value = values[i][j];
          obj[keys[i][j]] = value === void 0 ? null : value;
        }
        out.push(obj);
      } else {
        out.push(void 0);
      }
    }
  }
  return out;
}
__name(assembleMaps, "assembleMaps");
function invertStruct(struct, depth) {
  const keys = Object.keys(struct);
  const length = struct[keys[0]]?.length;
  const out = [];
  for (let i = 0; i < length; i++) {
    const obj = {};
    for (const key of keys) {
      if (struct[key].length !== length)
        throw new Error("parquet struct parsing error");
      obj[key] = struct[key][i];
    }
    if (depth) {
      out.push(invertStruct(obj, depth - 1));
    } else {
      out.push(obj);
    }
  }
  return out;
}
__name(invertStruct, "invertStruct");

// ../../node_modules/.pnpm/hyparquet@1.24.1/node_modules/hyparquet/src/delta.js
function deltaBinaryUnpack(reader, count3, output) {
  const int32 = output instanceof Int32Array;
  const blockSize = readVarInt(reader);
  const miniblockPerBlock = readVarInt(reader);
  readVarInt(reader);
  let value = readZigZagBigInt(reader);
  let outputIndex = 0;
  output[outputIndex++] = int32 ? Number(value) : value;
  const valuesPerMiniblock = blockSize / miniblockPerBlock;
  while (outputIndex < count3) {
    const minDelta = readZigZagBigInt(reader);
    const bitWidths = new Uint8Array(miniblockPerBlock);
    for (let i = 0; i < miniblockPerBlock; i++) {
      bitWidths[i] = reader.view.getUint8(reader.offset++);
    }
    for (let i = 0; i < miniblockPerBlock && outputIndex < count3; i++) {
      const bitWidth2 = BigInt(bitWidths[i]);
      if (bitWidth2) {
        let bitpackPos = 0n;
        let miniblockCount = valuesPerMiniblock;
        const mask = (1n << bitWidth2) - 1n;
        while (miniblockCount && outputIndex < count3) {
          let bits = BigInt(reader.view.getUint8(reader.offset)) >> bitpackPos & mask;
          bitpackPos += bitWidth2;
          while (bitpackPos >= 8) {
            bitpackPos -= 8n;
            reader.offset++;
            if (bitpackPos) {
              bits |= BigInt(reader.view.getUint8(reader.offset)) << bitWidth2 - bitpackPos & mask;
            }
          }
          const delta = minDelta + bits;
          value += delta;
          output[outputIndex++] = int32 ? Number(value) : value;
          miniblockCount--;
        }
        if (miniblockCount) {
          reader.offset += Math.ceil((miniblockCount * Number(bitWidth2) + Number(bitpackPos)) / 8);
        }
      } else {
        for (let j = 0; j < valuesPerMiniblock && outputIndex < count3; j++) {
          value += minDelta;
          output[outputIndex++] = int32 ? Number(value) : value;
        }
      }
    }
  }
}
__name(deltaBinaryUnpack, "deltaBinaryUnpack");
function deltaLengthByteArray(reader, count3, output) {
  const lengths = new Int32Array(count3);
  deltaBinaryUnpack(reader, count3, lengths);
  for (let i = 0; i < count3; i++) {
    output[i] = new Uint8Array(reader.view.buffer, reader.view.byteOffset + reader.offset, lengths[i]);
    reader.offset += lengths[i];
  }
}
__name(deltaLengthByteArray, "deltaLengthByteArray");
function deltaByteArray(reader, count3, output) {
  const prefixData = new Int32Array(count3);
  deltaBinaryUnpack(reader, count3, prefixData);
  const suffixData = new Int32Array(count3);
  deltaBinaryUnpack(reader, count3, suffixData);
  for (let i = 0; i < count3; i++) {
    const suffix = new Uint8Array(reader.view.buffer, reader.view.byteOffset + reader.offset, suffixData[i]);
    if (prefixData[i]) {
      output[i] = new Uint8Array(prefixData[i] + suffixData[i]);
      output[i].set(output[i - 1].subarray(0, prefixData[i]));
      output[i].set(suffix, prefixData[i]);
    } else {
      output[i] = suffix;
    }
    reader.offset += suffixData[i];
  }
}
__name(deltaByteArray, "deltaByteArray");

// ../../node_modules/.pnpm/hyparquet@1.24.1/node_modules/hyparquet/src/encoding.js
function bitWidth(value) {
  return 32 - Math.clz32(value);
}
__name(bitWidth, "bitWidth");
function readRleBitPackedHybrid(reader, width, output, length) {
  if (length === void 0) {
    length = reader.view.getUint32(reader.offset, true);
    reader.offset += 4;
  }
  const startOffset = reader.offset;
  let seen = 0;
  while (seen < output.length) {
    const header = readVarInt(reader);
    if (header & 1) {
      seen = readBitPacked(reader, header, width, output, seen);
    } else {
      const count3 = header >>> 1;
      readRle(reader, count3, width, output, seen);
      seen += count3;
    }
  }
  reader.offset = startOffset + length;
}
__name(readRleBitPackedHybrid, "readRleBitPackedHybrid");
function readRle(reader, count3, bitWidth2, output, seen) {
  const width = bitWidth2 + 7 >> 3;
  let value = 0;
  for (let i = 0; i < width; i++) {
    value |= reader.view.getUint8(reader.offset++) << (i << 3);
  }
  for (let i = 0; i < count3; i++) {
    output[seen + i] = value;
  }
}
__name(readRle, "readRle");
function readBitPacked(reader, header, bitWidth2, output, seen) {
  let count3 = header >> 1 << 3;
  const mask = (1 << bitWidth2) - 1;
  let data = 0;
  if (reader.offset < reader.view.byteLength) {
    data = reader.view.getUint8(reader.offset++);
  } else if (mask) {
    throw new Error(`parquet bitpack offset ${reader.offset} out of range`);
  }
  let left = 8;
  let right = 0;
  while (count3) {
    if (right > 8) {
      right -= 8;
      left -= 8;
      data >>>= 8;
    } else if (left - right < bitWidth2) {
      data |= reader.view.getUint8(reader.offset) << left;
      reader.offset++;
      left += 8;
    } else {
      if (seen < output.length) {
        output[seen++] = data >> right & mask;
      }
      count3--;
      right += bitWidth2;
    }
  }
  return seen;
}
__name(readBitPacked, "readBitPacked");
function byteStreamSplit(reader, count3, type, typeLength) {
  const width = byteWidth(type, typeLength);
  const bytes = new Uint8Array(count3 * width);
  for (let b = 0; b < width; b++) {
    for (let i = 0; i < count3; i++) {
      bytes[i * width + b] = reader.view.getUint8(reader.offset++);
    }
  }
  if (type === "FLOAT")
    return new Float32Array(bytes.buffer);
  else if (type === "DOUBLE")
    return new Float64Array(bytes.buffer);
  else if (type === "INT32")
    return new Int32Array(bytes.buffer);
  else if (type === "INT64")
    return new BigInt64Array(bytes.buffer);
  else if (type === "FIXED_LEN_BYTE_ARRAY") {
    const split = new Array(count3);
    for (let i = 0; i < count3; i++) {
      split[i] = bytes.subarray(i * width, (i + 1) * width);
    }
    return split;
  }
  throw new Error(`parquet byte_stream_split unsupported type: ${type}`);
}
__name(byteStreamSplit, "byteStreamSplit");
function byteWidth(type, typeLength) {
  switch (type) {
    case "INT32":
    case "FLOAT":
      return 4;
    case "INT64":
    case "DOUBLE":
      return 8;
    case "FIXED_LEN_BYTE_ARRAY":
      if (!typeLength)
        throw new Error("parquet byteWidth missing type_length");
      return typeLength;
    default:
      throw new Error(`parquet unsupported type: ${type}`);
  }
}
__name(byteWidth, "byteWidth");

// ../../node_modules/.pnpm/hyparquet@1.24.1/node_modules/hyparquet/src/plain.js
function readPlain(reader, type, count3, fixedLength) {
  if (count3 === 0)
    return [];
  if (type === "BOOLEAN") {
    return readPlainBoolean(reader, count3);
  } else if (type === "INT32") {
    return readPlainInt32(reader, count3);
  } else if (type === "INT64") {
    return readPlainInt64(reader, count3);
  } else if (type === "INT96") {
    return readPlainInt96(reader, count3);
  } else if (type === "FLOAT") {
    return readPlainFloat(reader, count3);
  } else if (type === "DOUBLE") {
    return readPlainDouble(reader, count3);
  } else if (type === "BYTE_ARRAY") {
    return readPlainByteArray(reader, count3);
  } else if (type === "FIXED_LEN_BYTE_ARRAY") {
    if (!fixedLength)
      throw new Error("parquet missing fixed length");
    return readPlainByteArrayFixed(reader, count3, fixedLength);
  } else {
    throw new Error(`parquet unhandled type: ${type}`);
  }
}
__name(readPlain, "readPlain");
function readPlainBoolean(reader, count3) {
  const values = new Array(count3);
  for (let i = 0; i < count3; i++) {
    const byteOffset = reader.offset + (i / 8 | 0);
    const bitOffset = i % 8;
    const byte = reader.view.getUint8(byteOffset);
    values[i] = (byte & 1 << bitOffset) !== 0;
  }
  reader.offset += Math.ceil(count3 / 8);
  return values;
}
__name(readPlainBoolean, "readPlainBoolean");
function readPlainInt32(reader, count3) {
  const values = (reader.view.byteOffset + reader.offset) % 4 ? new Int32Array(align(reader.view.buffer, reader.view.byteOffset + reader.offset, count3 * 4)) : new Int32Array(reader.view.buffer, reader.view.byteOffset + reader.offset, count3);
  reader.offset += count3 * 4;
  return values;
}
__name(readPlainInt32, "readPlainInt32");
function readPlainInt64(reader, count3) {
  const values = (reader.view.byteOffset + reader.offset) % 8 ? new BigInt64Array(align(reader.view.buffer, reader.view.byteOffset + reader.offset, count3 * 8)) : new BigInt64Array(reader.view.buffer, reader.view.byteOffset + reader.offset, count3);
  reader.offset += count3 * 8;
  return values;
}
__name(readPlainInt64, "readPlainInt64");
function readPlainInt96(reader, count3) {
  const values = new Array(count3);
  for (let i = 0; i < count3; i++) {
    const low = reader.view.getBigInt64(reader.offset + i * 12, true);
    const high = reader.view.getInt32(reader.offset + i * 12 + 8, true);
    values[i] = BigInt(high) << 64n | low;
  }
  reader.offset += count3 * 12;
  return values;
}
__name(readPlainInt96, "readPlainInt96");
function readPlainFloat(reader, count3) {
  const values = (reader.view.byteOffset + reader.offset) % 4 ? new Float32Array(align(reader.view.buffer, reader.view.byteOffset + reader.offset, count3 * 4)) : new Float32Array(reader.view.buffer, reader.view.byteOffset + reader.offset, count3);
  reader.offset += count3 * 4;
  return values;
}
__name(readPlainFloat, "readPlainFloat");
function readPlainDouble(reader, count3) {
  const values = (reader.view.byteOffset + reader.offset) % 8 ? new Float64Array(align(reader.view.buffer, reader.view.byteOffset + reader.offset, count3 * 8)) : new Float64Array(reader.view.buffer, reader.view.byteOffset + reader.offset, count3);
  reader.offset += count3 * 8;
  return values;
}
__name(readPlainDouble, "readPlainDouble");
function readPlainByteArray(reader, count3) {
  const values = new Array(count3);
  for (let i = 0; i < count3; i++) {
    const length = reader.view.getUint32(reader.offset, true);
    reader.offset += 4;
    values[i] = new Uint8Array(reader.view.buffer, reader.view.byteOffset + reader.offset, length);
    reader.offset += length;
  }
  return values;
}
__name(readPlainByteArray, "readPlainByteArray");
function readPlainByteArrayFixed(reader, count3, fixedLength) {
  const values = new Array(count3);
  for (let i = 0; i < count3; i++) {
    values[i] = new Uint8Array(reader.view.buffer, reader.view.byteOffset + reader.offset, fixedLength);
    reader.offset += fixedLength;
  }
  return values;
}
__name(readPlainByteArrayFixed, "readPlainByteArrayFixed");
function align(buffer, offset, size) {
  const aligned = new ArrayBuffer(size);
  new Uint8Array(aligned).set(new Uint8Array(buffer, offset, size));
  return aligned;
}
__name(align, "align");

// ../../node_modules/.pnpm/hyparquet@1.24.1/node_modules/hyparquet/src/snappy.js
var WORD_MASK = [0, 255, 65535, 16777215, 4294967295];
function copyBytes(fromArray, fromPos, toArray, toPos, length) {
  for (let i = 0; i < length; i++) {
    toArray[toPos + i] = fromArray[fromPos + i];
  }
}
__name(copyBytes, "copyBytes");
function snappyUncompress(input, output) {
  const inputLength = input.byteLength;
  const outputLength = output.byteLength;
  let pos = 0;
  let outPos = 0;
  while (pos < inputLength) {
    const c = input[pos];
    pos++;
    if (c < 128) {
      break;
    }
  }
  if (outputLength && pos >= inputLength) {
    throw new Error("invalid snappy length header");
  }
  while (pos < inputLength) {
    const c = input[pos];
    let len = 0;
    pos++;
    if (pos >= inputLength) {
      throw new Error("missing eof marker");
    }
    if ((c & 3) === 0) {
      let len2 = (c >>> 2) + 1;
      if (len2 > 60) {
        if (pos + 3 >= inputLength) {
          throw new Error("snappy error literal pos + 3 >= inputLength");
        }
        const lengthSize = len2 - 60;
        len2 = input[pos] + (input[pos + 1] << 8) + (input[pos + 2] << 16) + (input[pos + 3] << 24);
        len2 = (len2 & WORD_MASK[lengthSize]) + 1;
        pos += lengthSize;
      }
      if (pos + len2 > inputLength) {
        throw new Error("snappy error literal exceeds input length");
      }
      copyBytes(input, pos, output, outPos, len2);
      pos += len2;
      outPos += len2;
    } else {
      let offset = 0;
      switch (c & 3) {
        case 1:
          len = (c >>> 2 & 7) + 4;
          offset = input[pos] + (c >>> 5 << 8);
          pos++;
          break;
        case 2:
          if (inputLength <= pos + 1) {
            throw new Error("snappy error end of input");
          }
          len = (c >>> 2) + 1;
          offset = input[pos] + (input[pos + 1] << 8);
          pos += 2;
          break;
        case 3:
          if (inputLength <= pos + 3) {
            throw new Error("snappy error end of input");
          }
          len = (c >>> 2) + 1;
          offset = input[pos] + (input[pos + 1] << 8) + (input[pos + 2] << 16) + (input[pos + 3] << 24);
          pos += 4;
          break;
        default:
          break;
      }
      if (offset === 0 || isNaN(offset)) {
        throw new Error(`invalid offset ${offset} pos ${pos} inputLength ${inputLength}`);
      }
      if (offset > outPos) {
        throw new Error("cannot copy from before start of buffer");
      }
      copyBytes(output, outPos - offset, output, outPos, len);
      outPos += len;
    }
  }
  if (outPos !== outputLength)
    throw new Error("premature end of input");
}
__name(snappyUncompress, "snappyUncompress");

// ../../node_modules/.pnpm/hyparquet@1.24.1/node_modules/hyparquet/src/datapage.js
function readDataPage(bytes, daph, { type, element, schemaPath }) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const reader = { view, offset: 0 };
  let dataPage;
  const repetitionLevels = readRepetitionLevels(reader, daph, schemaPath);
  const { definitionLevels, numNulls } = readDefinitionLevels(reader, daph, schemaPath);
  const nValues = daph.num_values - numNulls;
  if (daph.encoding === "PLAIN") {
    dataPage = readPlain(reader, type, nValues, element.type_length);
  } else if (daph.encoding === "PLAIN_DICTIONARY" || daph.encoding === "RLE_DICTIONARY" || daph.encoding === "RLE") {
    const bitWidth2 = type === "BOOLEAN" ? 1 : view.getUint8(reader.offset++);
    if (bitWidth2) {
      dataPage = new Array(nValues);
      if (type === "BOOLEAN") {
        readRleBitPackedHybrid(reader, bitWidth2, dataPage);
        dataPage = dataPage.map((x) => !!x);
      } else {
        readRleBitPackedHybrid(reader, bitWidth2, dataPage, view.byteLength - reader.offset);
      }
    } else {
      dataPage = new Uint8Array(nValues);
    }
  } else if (daph.encoding === "BYTE_STREAM_SPLIT") {
    dataPage = byteStreamSplit(reader, nValues, type, element.type_length);
  } else if (daph.encoding === "DELTA_BINARY_PACKED") {
    const int32 = type === "INT32";
    dataPage = int32 ? new Int32Array(nValues) : new BigInt64Array(nValues);
    deltaBinaryUnpack(reader, nValues, dataPage);
  } else if (daph.encoding === "DELTA_LENGTH_BYTE_ARRAY") {
    dataPage = new Array(nValues);
    deltaLengthByteArray(reader, nValues, dataPage);
  } else {
    throw new Error(`parquet unsupported encoding: ${daph.encoding}`);
  }
  return { definitionLevels, repetitionLevels, dataPage };
}
__name(readDataPage, "readDataPage");
function readRepetitionLevels(reader, daph, schemaPath) {
  if (schemaPath.length > 1) {
    const maxRepetitionLevel = getMaxRepetitionLevel(schemaPath);
    if (maxRepetitionLevel) {
      const values = new Array(daph.num_values);
      readRleBitPackedHybrid(reader, bitWidth(maxRepetitionLevel), values);
      return values;
    }
  }
  return [];
}
__name(readRepetitionLevels, "readRepetitionLevels");
function readDefinitionLevels(reader, daph, schemaPath) {
  const maxDefinitionLevel = getMaxDefinitionLevel(schemaPath);
  if (!maxDefinitionLevel)
    return { definitionLevels: [], numNulls: 0 };
  const definitionLevels = new Array(daph.num_values);
  readRleBitPackedHybrid(reader, bitWidth(maxDefinitionLevel), definitionLevels);
  let numNulls = daph.num_values;
  for (const def of definitionLevels) {
    if (def === maxDefinitionLevel)
      numNulls--;
  }
  if (numNulls === 0)
    definitionLevels.length = 0;
  return { definitionLevels, numNulls };
}
__name(readDefinitionLevels, "readDefinitionLevels");
function decompressPage(compressedBytes, uncompressed_page_size, codec, compressors2) {
  let page;
  const customDecompressor = compressors2?.[codec];
  if (codec === "UNCOMPRESSED") {
    page = compressedBytes;
  } else if (customDecompressor) {
    page = customDecompressor(compressedBytes, uncompressed_page_size);
  } else if (codec === "SNAPPY") {
    page = new Uint8Array(uncompressed_page_size);
    snappyUncompress(compressedBytes, page);
  } else {
    throw new Error(`parquet unsupported compression codec: ${codec}`);
  }
  if (page?.length !== uncompressed_page_size) {
    throw new Error(`parquet decompressed page length ${page?.length} does not match header ${uncompressed_page_size}`);
  }
  return page;
}
__name(decompressPage, "decompressPage");
function readDataPageV2(compressedBytes, ph, columnDecoder) {
  const view = new DataView(compressedBytes.buffer, compressedBytes.byteOffset, compressedBytes.byteLength);
  const reader = { view, offset: 0 };
  const { type, element, schemaPath, codec, compressors: compressors2 } = columnDecoder;
  const daph2 = ph.data_page_header_v2;
  if (!daph2)
    throw new Error("parquet data page header v2 is undefined");
  const repetitionLevels = readRepetitionLevelsV2(reader, daph2, schemaPath);
  reader.offset = daph2.repetition_levels_byte_length;
  const definitionLevels = readDefinitionLevelsV2(reader, daph2, schemaPath);
  const uncompressedPageSize = ph.uncompressed_page_size - daph2.definition_levels_byte_length - daph2.repetition_levels_byte_length;
  let page = compressedBytes.subarray(reader.offset);
  if (daph2.is_compressed !== false) {
    page = decompressPage(page, uncompressedPageSize, codec, compressors2);
  }
  const pageView = new DataView(page.buffer, page.byteOffset, page.byteLength);
  const pageReader = { view: pageView, offset: 0 };
  let dataPage;
  const nValues = daph2.num_values - daph2.num_nulls;
  if (daph2.encoding === "PLAIN") {
    dataPage = readPlain(pageReader, type, nValues, element.type_length);
  } else if (daph2.encoding === "RLE") {
    dataPage = new Array(nValues);
    readRleBitPackedHybrid(pageReader, 1, dataPage);
    dataPage = dataPage.map((x) => !!x);
  } else if (daph2.encoding === "PLAIN_DICTIONARY" || daph2.encoding === "RLE_DICTIONARY") {
    const bitWidth2 = pageView.getUint8(pageReader.offset++);
    dataPage = new Array(nValues);
    readRleBitPackedHybrid(pageReader, bitWidth2, dataPage, uncompressedPageSize - 1);
  } else if (daph2.encoding === "DELTA_BINARY_PACKED") {
    const int32 = type === "INT32";
    dataPage = int32 ? new Int32Array(nValues) : new BigInt64Array(nValues);
    deltaBinaryUnpack(pageReader, nValues, dataPage);
  } else if (daph2.encoding === "DELTA_LENGTH_BYTE_ARRAY") {
    dataPage = new Array(nValues);
    deltaLengthByteArray(pageReader, nValues, dataPage);
  } else if (daph2.encoding === "DELTA_BYTE_ARRAY") {
    dataPage = new Array(nValues);
    deltaByteArray(pageReader, nValues, dataPage);
  } else if (daph2.encoding === "BYTE_STREAM_SPLIT") {
    dataPage = byteStreamSplit(pageReader, nValues, type, element.type_length);
  } else {
    throw new Error(`parquet unsupported encoding: ${daph2.encoding}`);
  }
  return { definitionLevels, repetitionLevels, dataPage };
}
__name(readDataPageV2, "readDataPageV2");
function readRepetitionLevelsV2(reader, daph2, schemaPath) {
  const maxRepetitionLevel = getMaxRepetitionLevel(schemaPath);
  if (!maxRepetitionLevel)
    return [];
  const values = new Array(daph2.num_values);
  readRleBitPackedHybrid(reader, bitWidth(maxRepetitionLevel), values, daph2.repetition_levels_byte_length);
  return values;
}
__name(readRepetitionLevelsV2, "readRepetitionLevelsV2");
function readDefinitionLevelsV2(reader, daph2, schemaPath) {
  const maxDefinitionLevel = getMaxDefinitionLevel(schemaPath);
  if (maxDefinitionLevel) {
    const values = new Array(daph2.num_values);
    readRleBitPackedHybrid(reader, bitWidth(maxDefinitionLevel), values, daph2.definition_levels_byte_length);
    return values;
  }
}
__name(readDefinitionLevelsV2, "readDefinitionLevelsV2");

// ../../node_modules/.pnpm/hyparquet@1.24.1/node_modules/hyparquet/src/column.js
function readColumn(reader, { groupStart, selectStart, selectEnd }, columnDecoder, onPage) {
  const { pathInSchema, schemaPath } = columnDecoder;
  const isFlat = isFlatColumn(schemaPath);
  const chunks = [];
  let dictionary = void 0;
  let lastChunk = void 0;
  let rowCount = 0;
  const emitLastChunk = onPage && (() => {
    lastChunk && onPage({
      pathInSchema,
      columnData: lastChunk,
      rowStart: groupStart + rowCount - lastChunk.length,
      rowEnd: groupStart + rowCount
    });
  });
  while (isFlat ? rowCount < selectEnd : reader.offset < reader.view.byteLength - 1) {
    if (reader.offset >= reader.view.byteLength - 1)
      break;
    const header = parquetHeader(reader);
    if (header.type === "DICTIONARY_PAGE") {
      dictionary = readPage(reader, header, columnDecoder, dictionary, void 0, 0);
      dictionary = convert(dictionary, columnDecoder);
    } else {
      const lastChunkLength = lastChunk?.length || 0;
      const values = readPage(reader, header, columnDecoder, dictionary, lastChunk, selectStart - rowCount);
      if (lastChunk === values) {
        rowCount += values.length - lastChunkLength;
      } else {
        emitLastChunk?.();
        chunks.push(values);
        rowCount += values.length;
        lastChunk = values;
      }
    }
  }
  emitLastChunk?.();
  return chunks;
}
__name(readColumn, "readColumn");
function readPage(reader, header, columnDecoder, dictionary, previousChunk, pageStart) {
  const { type, element, schemaPath, codec, compressors: compressors2 } = columnDecoder;
  const compressedBytes = new Uint8Array(
    reader.view.buffer,
    reader.view.byteOffset + reader.offset,
    header.compressed_page_size
  );
  reader.offset += header.compressed_page_size;
  if (header.type === "DATA_PAGE") {
    const daph = header.data_page_header;
    if (!daph)
      throw new Error("parquet data page header is undefined");
    if (pageStart > daph.num_values && isFlatColumn(schemaPath)) {
      return new Array(daph.num_values);
    }
    const page = decompressPage(compressedBytes, Number(header.uncompressed_page_size), codec, compressors2);
    const { definitionLevels, repetitionLevels, dataPage } = readDataPage(page, daph, columnDecoder);
    const values = convertWithDictionary(dataPage, dictionary, daph.encoding, columnDecoder);
    const output = Array.isArray(previousChunk) ? previousChunk : [];
    return assembleLists(output, definitionLevels, repetitionLevels, values, schemaPath);
  } else if (header.type === "DATA_PAGE_V2") {
    const daph2 = header.data_page_header_v2;
    if (!daph2)
      throw new Error("parquet data page header v2 is undefined");
    if (pageStart > daph2.num_rows) {
      return new Array(daph2.num_values);
    }
    const { definitionLevels, repetitionLevels, dataPage } = readDataPageV2(compressedBytes, header, columnDecoder);
    const values = convertWithDictionary(dataPage, dictionary, daph2.encoding, columnDecoder);
    const output = Array.isArray(previousChunk) ? previousChunk : [];
    return assembleLists(output, definitionLevels, repetitionLevels, values, schemaPath);
  } else if (header.type === "DICTIONARY_PAGE") {
    const diph = header.dictionary_page_header;
    if (!diph)
      throw new Error("parquet dictionary page header is undefined");
    const page = decompressPage(
      compressedBytes,
      Number(header.uncompressed_page_size),
      codec,
      compressors2
    );
    const reader2 = { view: new DataView(page.buffer, page.byteOffset, page.byteLength), offset: 0 };
    return readPlain(reader2, type, diph.num_values, element.type_length);
  } else {
    throw new Error(`parquet unsupported page type: ${header.type}`);
  }
}
__name(readPage, "readPage");
function parquetHeader(reader) {
  const header = deserializeTCompactProtocol(reader);
  const type = PageTypes[header.field_1];
  const uncompressed_page_size = header.field_2;
  const compressed_page_size = header.field_3;
  const crc = header.field_4;
  const data_page_header = header.field_5 && {
    num_values: header.field_5.field_1,
    encoding: Encodings[header.field_5.field_2],
    definition_level_encoding: Encodings[header.field_5.field_3],
    repetition_level_encoding: Encodings[header.field_5.field_4],
    statistics: header.field_5.field_5 && {
      max: header.field_5.field_5.field_1,
      min: header.field_5.field_5.field_2,
      null_count: header.field_5.field_5.field_3,
      distinct_count: header.field_5.field_5.field_4,
      max_value: header.field_5.field_5.field_5,
      min_value: header.field_5.field_5.field_6
    }
  };
  const index_page_header = header.field_6;
  const dictionary_page_header = header.field_7 && {
    num_values: header.field_7.field_1,
    encoding: Encodings[header.field_7.field_2],
    is_sorted: header.field_7.field_3
  };
  const data_page_header_v2 = header.field_8 && {
    num_values: header.field_8.field_1,
    num_nulls: header.field_8.field_2,
    num_rows: header.field_8.field_3,
    encoding: Encodings[header.field_8.field_4],
    definition_levels_byte_length: header.field_8.field_5,
    repetition_levels_byte_length: header.field_8.field_6,
    is_compressed: header.field_8.field_7 === void 0 ? true : header.field_8.field_7,
    // default true
    statistics: header.field_8.field_8
  };
  return {
    type,
    uncompressed_page_size,
    compressed_page_size,
    crc,
    data_page_header,
    index_page_header,
    dictionary_page_header,
    data_page_header_v2
  };
}
__name(parquetHeader, "parquetHeader");

// ../../node_modules/.pnpm/hyparquet@1.24.1/node_modules/hyparquet/src/rowgroup.js
function readRowGroup(options, { metadata }, groupPlan) {
  const { file, compressors: compressors2, utf8 } = options;
  const asyncColumns = [];
  const parsers = { ...DEFAULT_PARSERS, ...options.parsers };
  for (const chunkPlan of groupPlan.chunks) {
    const { columnMetadata } = chunkPlan;
    const schemaPath = getSchemaPath(metadata.schema, columnMetadata.path_in_schema);
    const columnDecoder = {
      pathInSchema: columnMetadata.path_in_schema,
      type: columnMetadata.type,
      element: schemaPath[schemaPath.length - 1].element,
      schemaPath,
      codec: columnMetadata.codec,
      parsers,
      compressors: compressors2,
      utf8
    };
    if (!("offsetIndex" in chunkPlan)) {
      asyncColumns.push({
        pathInSchema: columnMetadata.path_in_schema,
        data: Promise.resolve(file.slice(chunkPlan.range.startByte, chunkPlan.range.endByte)).then((buffer) => {
          const reader = { view: new DataView(buffer), offset: 0 };
          return {
            pageSkip: 0,
            data: readColumn(reader, groupPlan, columnDecoder, options.onPage)
          };
        })
      });
      continue;
    }
    asyncColumns.push({
      pathInSchema: columnMetadata.path_in_schema,
      // fetch offset index
      data: Promise.resolve(file.slice(chunkPlan.offsetIndex.startByte, chunkPlan.offsetIndex.endByte)).then(async (arrayBuffer) => {
        const offsetIndex = readOffsetIndex({ view: new DataView(arrayBuffer), offset: 0 });
        const { selectStart, selectEnd } = groupPlan;
        const pages = offsetIndex.page_locations;
        let startByte = NaN;
        let endByte = NaN;
        let pageSkip = 0;
        for (let i = 0; i < pages.length; i++) {
          const page = pages[i];
          const pageStart = Number(page.first_row_index);
          const pageEnd = i + 1 < pages.length ? Number(pages[i + 1].first_row_index) : groupPlan.groupRows;
          if (pageStart < selectEnd && pageEnd > selectStart) {
            if (Number.isNaN(startByte)) {
              startByte = Number(page.offset);
              pageSkip = pageStart;
            }
            endByte = Number(page.offset) + page.compressed_page_size;
          }
        }
        const buffer = await file.slice(startByte, endByte);
        const reader = { view: new DataView(buffer), offset: 0 };
        const adjustedGroupPlan = pageSkip ? {
          ...groupPlan,
          groupStart: groupPlan.groupStart + pageSkip,
          selectStart: groupPlan.selectStart - pageSkip,
          selectEnd: groupPlan.selectEnd - pageSkip
        } : groupPlan;
        return {
          data: readColumn(reader, adjustedGroupPlan, columnDecoder, options.onPage),
          pageSkip
        };
      })
    });
  }
  return { groupStart: groupPlan.groupStart, groupRows: groupPlan.groupRows, asyncColumns };
}
__name(readRowGroup, "readRowGroup");
async function asyncGroupToRows({ asyncColumns }, selectStart, selectEnd, columns, rowFormat) {
  const asyncPages = await Promise.all(asyncColumns.map(async ({ data }) => {
    const pages = await data;
    return {
      ...pages,
      data: flatten(pages.data)
    };
  }));
  const includedColumnNames = asyncColumns.map((child) => child.pathInSchema[0]).filter((name) => !columns || columns.includes(name));
  const columnOrder = columns ?? includedColumnNames;
  const columnIndexes = columnOrder.map((name) => asyncColumns.findIndex((column) => column.pathInSchema[0] === name));
  const selectCount = selectEnd - selectStart;
  if (rowFormat === "object") {
    const groupData2 = Array(selectCount);
    for (let selectRow = 0; selectRow < selectCount; selectRow++) {
      const row = selectStart + selectRow;
      const rowData = {};
      for (let i = 0; i < asyncColumns.length; i++) {
        const { data, pageSkip } = asyncPages[i];
        rowData[asyncColumns[i].pathInSchema[0]] = data[row - pageSkip];
      }
      groupData2[selectRow] = rowData;
    }
    return groupData2;
  }
  const groupData = Array(selectCount);
  for (let selectRow = 0; selectRow < selectCount; selectRow++) {
    const row = selectStart + selectRow;
    const rowData = Array(asyncColumns.length);
    for (let i = 0; i < columnOrder.length; i++) {
      const colIdx = columnIndexes[i];
      if (colIdx >= 0) {
        const { data, pageSkip } = asyncPages[colIdx];
        rowData[i] = data[row - pageSkip];
      }
    }
    groupData[selectRow] = rowData;
  }
  return groupData;
}
__name(asyncGroupToRows, "asyncGroupToRows");
function assembleAsync(asyncRowGroup, schemaTree2, parsers) {
  const { asyncColumns } = asyncRowGroup;
  parsers = { ...DEFAULT_PARSERS, ...parsers };
  const assembled = [];
  for (const child of schemaTree2.children) {
    if (child.children.length) {
      const childColumns = asyncColumns.filter((column) => column.pathInSchema[0] === child.element.name);
      if (!childColumns.length)
        continue;
      const flatData = /* @__PURE__ */ new Map();
      const data = Promise.all(childColumns.map((column) => {
        return column.data.then(({ data: data2 }) => {
          flatData.set(column.pathInSchema.join("."), flatten(data2));
        });
      })).then(() => {
        assembleNested(flatData, child, parsers);
        const flatColumn = flatData.get(child.path.join("."));
        if (!flatColumn)
          throw new Error("parquet column data not assembled");
        return { data: [flatColumn], pageSkip: 0 };
      });
      assembled.push({ pathInSchema: child.path, data });
    } else {
      const asyncColumn = asyncColumns.find((column) => column.pathInSchema[0] === child.element.name);
      if (asyncColumn) {
        assembled.push(asyncColumn);
      }
    }
  }
  return { ...asyncRowGroup, asyncColumns: assembled };
}
__name(assembleAsync, "assembleAsync");

// ../../node_modules/.pnpm/hyparquet@1.24.1/node_modules/hyparquet/src/read.js
async function parquetRead(options) {
  options.metadata ??= await parquetMetadataAsync(options.file, options);
  const { rowStart = 0, rowEnd, columns, onChunk, onComplete, rowFormat, filter, filterStrict = true } = options;
  if (filter && rowFormat !== "object") {
    throw new Error('parquet filter requires rowFormat: "object"');
  }
  const filterColumns = columnsNeededForFilter(filter);
  if (filterColumns.length) {
    const schemaColumns = parquetSchema(options.metadata).children.map((c) => c.element.name);
    const missingColumns = filterColumns.filter((c) => !schemaColumns.includes(c));
    if (missingColumns.length) {
      throw new Error(`parquet filter columns not found: ${missingColumns.join(", ")}`);
    }
  }
  let readColumns = columns;
  let requiresProjection = false;
  if (columns && filter) {
    const missingFilterColumns = filterColumns.filter((c) => !columns.includes(c));
    if (missingFilterColumns.length) {
      readColumns = [...columns, ...missingFilterColumns];
      requiresProjection = true;
    }
  }
  const readOptions = readColumns !== columns ? { ...options, columns: readColumns } : options;
  const asyncGroups = parquetReadAsync(readOptions);
  if (!onComplete && !onChunk) {
    for (const { asyncColumns } of asyncGroups) {
      for (const { data } of asyncColumns)
        await data;
    }
    return;
  }
  const schemaTree2 = parquetSchema(options.metadata);
  const assembled = asyncGroups.map((arg) => assembleAsync(arg, schemaTree2, options.parsers));
  if (onChunk) {
    for (const asyncGroup of assembled) {
      for (const asyncColumn of asyncGroup.asyncColumns) {
        asyncColumn.data.then(({ data, pageSkip }) => {
          let rowStart2 = asyncGroup.groupStart + pageSkip;
          for (const columnData of data) {
            onChunk({
              columnName: asyncColumn.pathInSchema[0],
              columnData,
              rowStart: rowStart2,
              rowEnd: rowStart2 + columnData.length
            });
            rowStart2 += columnData.length;
          }
        });
      }
    }
  }
  if (onComplete) {
    const rows = [];
    for (const asyncGroup of assembled) {
      const selectStart = Math.max(rowStart - asyncGroup.groupStart, 0);
      const selectEnd = Math.min((rowEnd ?? Infinity) - asyncGroup.groupStart, asyncGroup.groupRows);
      const groupData = rowFormat === "object" ? await asyncGroupToRows(asyncGroup, selectStart, selectEnd, readColumns, "object") : await asyncGroupToRows(asyncGroup, selectStart, selectEnd, columns, "array");
      if (filter) {
        for (
          const row of
          /** @type {Record<string, any>[]} */
          groupData
        ) {
          if (matchFilter(row, filter, filterStrict)) {
            if (requiresProjection && columns) {
              for (const col of filterColumns) {
                if (!columns.includes(col))
                  delete row[col];
              }
            }
            rows.push(row);
          }
        }
      } else {
        concat(rows, groupData);
      }
    }
    onComplete(rows);
  } else {
    for (const { asyncColumns } of assembled) {
      for (const { data } of asyncColumns)
        await data;
    }
  }
}
__name(parquetRead, "parquetRead");
function parquetReadAsync(options) {
  if (!options.metadata)
    throw new Error("parquet requires metadata");
  const plan = parquetPlan(options);
  options.file = prefetchAsyncBuffer(options.file, plan);
  return plan.groups.map((groupPlan) => readRowGroup(options, plan, groupPlan));
}
__name(parquetReadAsync, "parquetReadAsync");
function parquetReadObjects(options) {
  return new Promise((onComplete, reject) => {
    parquetRead({
      ...options,
      rowFormat: "object",
      // force object output
      onComplete
    }).catch(reject);
  });
}
__name(parquetReadObjects, "parquetReadObjects");

// src/lib/parquet.ts
var compressors = {
  SNAPPY(input, outputLength) {
    const output = new Uint8Array(outputLength);
    snappyUncompress(input, output);
    return output;
  }
};
async function createAssetBuffer(env2, path) {
  const response = await fetchAsset(env2, path);
  if (!response.ok) {
    throw new Error(`Failed to fetch asset ${path}: ${response.status}`);
  }
  const contentLength = response.headers.get("Content-Length");
  const byteLength = contentLength ? parseInt(contentLength, 10) : 0;
  let cachedData = null;
  const CACHE_THRESHOLD = 10 * 1024 * 1024;
  if (byteLength > 0 && byteLength < CACHE_THRESHOLD) {
    cachedData = await response.arrayBuffer();
  }
  return {
    byteLength,
    async slice(start, end) {
      const effectiveEnd = end ?? byteLength;
      if (cachedData) {
        return cachedData.slice(start, effectiveEnd);
      }
      const rangeResponse = await fetchAssetRange(env2, path, start, effectiveEnd);
      if (!rangeResponse.ok && rangeResponse.status !== 206) {
        throw new Error(`Failed to fetch range ${start}-${effectiveEnd} from ${path}`);
      }
      return rangeResponse.arrayBuffer();
    }
  };
}
__name(createAssetBuffer, "createAssetBuffer");
async function readParquetRows(env2, path, options = {}) {
  const buffer = await createAssetBuffer(env2, path);
  const readOpts = {
    file: buffer,
    compressors
  };
  if (options.columns) {
    readOpts.columns = options.columns;
  }
  if (options.rowGroups) {
    readOpts.rowGroups = options.rowGroups;
  }
  let rows = await parquetReadObjects(readOpts);
  if (options.filter) {
    rows = rows.filter(options.filter);
  }
  if (options.offset || options.limit) {
    const start = options.offset ?? 0;
    const end = options.limit ? start + options.limit : void 0;
    rows = rows.slice(start, end);
  }
  return rows;
}
__name(readParquetRows, "readParquetRows");
async function findEntityInParquet(env2, path, entityId) {
  const rows = await readParquetRows(env2, path, {
    columns: ["id", "label", "description", "types", "labels", "descriptions", "aliases", "sitelinks", "claims", "modified"],
    filter: (row) => row.id === entityId,
    limit: 1
  });
  return rows.length > 0 ? rows[0] : null;
}
__name(findEntityInParquet, "findEntityInParquet");
async function findEntitiesInParquet(env2, path, entityIds) {
  const rows = await readParquetRows(env2, path, {
    columns: ["id", "label", "description", "types", "labels", "descriptions", "aliases", "sitelinks", "claims", "modified"],
    filter: (row) => entityIds.has(row.id)
  });
  return rows;
}
__name(findEntitiesInParquet, "findEntitiesInParquet");
function flatEntityToWikidata(flat) {
  const labels = safeJsonParse(flat.labels, {});
  const descriptions = safeJsonParse(flat.descriptions, {});
  const aliases = safeJsonParse(flat.aliases, {});
  const claims = safeJsonParse(flat.claims, {});
  const sitelinks = safeJsonParse(flat.sitelinks, {});
  const types = safeJsonParse(flat.types, []);
  const entityType = flat.id.startsWith("P") ? "property" : "item";
  if (entityType === "property") {
    return {
      type: "property",
      id: flat.id,
      labels,
      descriptions,
      aliases,
      claims,
      datatype: "",
      // Would need to be stored separately
      modified: flat.modified ?? void 0
    };
  }
  return {
    type: "item",
    id: flat.id,
    labels,
    descriptions,
    aliases,
    claims,
    sitelinks,
    modified: flat.modified ?? void 0
  };
}
__name(flatEntityToWikidata, "flatEntityToWikidata");
async function readSearchIndex(env2, path, options = {}) {
  const queryLower = options.query?.toLowerCase();
  return readParquetRows(env2, path, {
    columns: ["id", "label", "labelNormalized", "description", "language", "type", "popularity"],
    filter: queryLower ? (row) => {
      const normalized = row.labelNormalized?.toLowerCase();
      return normalized?.startsWith(queryLower) || normalized?.includes(queryLower);
    } : void 0,
    limit: options.limit
  });
}
__name(readSearchIndex, "readSearchIndex");
async function readGeoIndex(env2, path, options = {}) {
  return readParquetRows(env2, path, {
    columns: ["id", "label", "latitude", "longitude", "geohash", "instanceOf"],
    filter: options.bounds ? (row) => {
      const lat = row.latitude;
      const lng = row.longitude;
      return lat >= options.bounds.minLat && lat <= options.bounds.maxLat && lng >= options.bounds.minLng && lng <= options.bounds.maxLng;
    } : void 0,
    limit: options.limit
  });
}
__name(readGeoIndex, "readGeoIndex");
async function readExternalIdIndex(env2, path, propertyId, value) {
  const rows = await readParquetRows(env2, path, {
    columns: ["entityId", "propertyId", "value"],
    filter: (row) => row.propertyId === propertyId && row.value === value,
    limit: 1
  });
  return rows.length > 0 ? rows[0] : null;
}
__name(readExternalIdIndex, "readExternalIdIndex");
function safeJsonParse(json, fallback) {
  if (!json)
    return fallback;
  try {
    return JSON.parse(json);
  } catch {
    return fallback;
  }
}
__name(safeJsonParse, "safeJsonParse");

// src/routes/entity.ts
async function handleGetEntity(qid, env2, ctx) {
  const startTime = Date.now();
  if (!isValidEntityId(qid)) {
    return errorResponse({
      code: "INVALID_ENTITY_ID",
      message: `Invalid entity ID: ${qid}. Expected format: Q[number], P[number], or L[number]`
    }, 400);
  }
  const cacheKey = entityCacheKey(qid);
  const cached = await cacheGet(env2, cacheKey);
  if (cached) {
    return jsonResponse(
      { entity: cached.data },
      {
        cached: true,
        cacheAge: cached.age,
        took: Date.now() - startTime
      }
    );
  }
  const manifest = await loadManifest(env2);
  if (!manifest) {
    return errorResponse({
      code: "MANIFEST_UNAVAILABLE",
      message: "Data manifest is not available"
    }, 503);
  }
  const entity = await findEntity(qid, env2, manifest);
  if (!entity) {
    return errorResponse({
      code: "ENTITY_NOT_FOUND",
      message: `Entity ${qid} not found`
    }, 404);
  }
  ctx.waitUntil(
    cacheSet(env2, cacheKey, entity, DEFAULT_CACHE_TTLS.entity)
  );
  return jsonResponse(
    { entity },
    {
      cached: false,
      took: Date.now() - startTime
    }
  );
}
__name(handleGetEntity, "handleGetEntity");
async function handleGetEntityClaims(qid, property, env2, ctx) {
  const startTime = Date.now();
  if (!isValidEntityId(qid)) {
    return errorResponse({
      code: "INVALID_ENTITY_ID",
      message: `Invalid entity ID: ${qid}`
    }, 400);
  }
  if (!property.match(/^P\d+$/)) {
    return errorResponse({
      code: "INVALID_PROPERTY_ID",
      message: `Invalid property ID: ${property}. Expected format: P[number]`
    }, 400);
  }
  const cacheKey = entityCacheKey(qid);
  let entity = null;
  const cached = await cacheGet(env2, cacheKey);
  if (cached) {
    entity = cached.data;
  } else {
    const manifest = await loadManifest(env2);
    if (!manifest) {
      return errorResponse({
        code: "MANIFEST_UNAVAILABLE",
        message: "Data manifest is not available"
      }, 503);
    }
    entity = await findEntity(qid, env2, manifest);
  }
  if (!entity) {
    return errorResponse({
      code: "ENTITY_NOT_FOUND",
      message: `Entity ${qid} not found`
    }, 404);
  }
  const claims = entity.claims[property] ?? [];
  return jsonResponse({
    entityId: qid,
    property,
    claims,
    count: claims.length
  }, {
    cached: !!cached,
    took: Date.now() - startTime
  });
}
__name(handleGetEntityClaims, "handleGetEntityClaims");
async function handleGetEntities(request, env2, ctx) {
  const startTime = Date.now();
  const url = new URL(request.url);
  const idsParam = url.searchParams.get("ids");
  if (idsParam === null) {
    return errorResponse({
      code: "MISSING_IDS",
      message: "Missing required parameter: ids"
    }, 400);
  }
  const ids = idsParam.split(",").map((id) => id.trim()).filter(Boolean);
  if (ids.length === 0) {
    return errorResponse({
      code: "EMPTY_IDS",
      message: "No valid entity IDs provided"
    }, 400);
  }
  if (ids.length > 50) {
    return errorResponse({
      code: "TOO_MANY_IDS",
      message: `Too many IDs requested. Maximum is 50, got ${ids.length}`
    }, 400);
  }
  const invalidIds = ids.filter((id) => !isValidEntityId(id));
  if (invalidIds.length > 0) {
    return errorResponse({
      code: "INVALID_IDS",
      message: `Invalid entity IDs: ${invalidIds.join(", ")}`,
      details: { invalidIds }
    }, 400);
  }
  const manifest = await loadManifest(env2);
  if (!manifest) {
    return errorResponse({
      code: "MANIFEST_UNAVAILABLE",
      message: "Data manifest is not available"
    }, 503);
  }
  const entities = {};
  const missing = [];
  const cachePromises = [];
  const uncachedIds = [];
  await Promise.all(ids.map(async (id) => {
    const cacheKey = entityCacheKey(id);
    const cached = await cacheGet(env2, cacheKey);
    if (cached) {
      entities[id] = cached.data;
    } else {
      uncachedIds.push(id);
    }
  }));
  if (uncachedIds.length > 0) {
    const fileToIds = /* @__PURE__ */ new Map();
    for (const id of uncachedIds) {
      const files = getFilesForEntityId(manifest, id);
      for (const file of files) {
        if (!fileToIds.has(file)) {
          fileToIds.set(file, /* @__PURE__ */ new Set());
        }
        fileToIds.get(file).add(id);
      }
    }
    const remainingIds = new Set(uncachedIds);
    await Promise.all(
      Array.from(fileToIds.entries()).map(async ([file, idsInFile]) => {
        try {
          const foundEntities = await findEntitiesInParquet(env2, file, idsInFile);
          for (const flat of foundEntities) {
            const entity = flatEntityToWikidata(flat);
            entities[flat.id] = entity;
            remainingIds.delete(flat.id);
            cachePromises.push(
              cacheSet(env2, entityCacheKey(flat.id), entity, DEFAULT_CACHE_TTLS.entity)
            );
          }
        } catch (error3) {
          console.error(`Error fetching from ${file}:`, error3);
        }
      })
    );
    missing.push(...remainingIds);
  }
  ctx.waitUntil(Promise.all(cachePromises));
  return jsonResponse(
    { entities, missing },
    {
      cached: uncachedIds.length === 0,
      took: Date.now() - startTime
    }
  );
}
__name(handleGetEntities, "handleGetEntities");
async function findEntity(entityId, env2, manifest) {
  const entityType = getEntityType(entityId);
  if (entityType === "property" && manifest.properties.file) {
    try {
      const flat = await findEntityInParquet(env2, manifest.properties.file, entityId);
      return flat ? flatEntityToWikidata(flat) : null;
    } catch (error3) {
      console.error(`Error fetching property ${entityId}:`, error3);
      return null;
    }
  }
  const files = getFilesForEntityId(manifest, entityId);
  if (files.length === 0) {
    console.warn(`No files found for entity ${entityId}`);
    return null;
  }
  for (const file of files) {
    try {
      const flat = await findEntityInParquet(env2, file, entityId);
      if (flat) {
        return flatEntityToWikidata(flat);
      }
    } catch (error3) {
      console.error(`Error fetching ${entityId} from ${file}:`, error3);
    }
  }
  return null;
}
__name(findEntity, "findEntity");
function jsonResponse(data, meta) {
  const response = {
    success: true,
    data,
    meta: {
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      cached: meta?.cached ?? false,
      cacheAge: meta?.cacheAge,
      took: meta?.took
    }
  };
  return new Response(JSON.stringify(response), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": `public, max-age=${DEFAULT_CACHE_TTLS.entity}`
    }
  });
}
__name(jsonResponse, "jsonResponse");
function errorResponse(error3, status) {
  const response = {
    success: false,
    error: error3,
    meta: {
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      cached: false
    }
  };
  return new Response(JSON.stringify(response), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-cache"
    }
  });
}
__name(errorResponse, "errorResponse");

// src/routes/search.ts
async function handleSearch(request, env2, ctx) {
  const startTime = Date.now();
  const url = new URL(request.url);
  const query = url.searchParams.get("q") ?? url.searchParams.get("query");
  const language = url.searchParams.get("lang") ?? url.searchParams.get("language") ?? "en";
  const typeParam = url.searchParams.get("type");
  const limitParam = url.searchParams.get("limit");
  const offsetParam = url.searchParams.get("offset");
  if (!query || query.trim().length === 0) {
    return errorResponse2({
      code: "MISSING_QUERY",
      message: "Missing required parameter: q (query)"
    }, 400);
  }
  if (query.length > 200) {
    return errorResponse2({
      code: "QUERY_TOO_LONG",
      message: "Query exceeds maximum length of 200 characters"
    }, 400);
  }
  const validTypes = ["item", "property", "lexeme"];
  const entityType = typeParam;
  if (entityType && !validTypes.includes(entityType)) {
    return errorResponse2({
      code: "INVALID_TYPE",
      message: `Invalid type: ${typeParam}. Valid types: ${validTypes.join(", ")}`
    }, 400);
  }
  const limit = Math.min(Math.max(parseInt(limitParam ?? "10", 10), 1), 100);
  const offset = Math.max(parseInt(offsetParam ?? "0", 10), 0);
  const cacheKey = searchCacheKey(query, language, typeParam ?? void 0, limit, offset);
  const cached = await cacheGet(env2, cacheKey);
  if (cached) {
    return jsonResponse2(cached.data, {
      cached: true,
      cacheAge: cached.age,
      took: Date.now() - startTime
    });
  }
  const manifest = await loadManifest(env2);
  if (!manifest) {
    return errorResponse2({
      code: "MANIFEST_UNAVAILABLE",
      message: "Data manifest is not available"
    }, 503);
  }
  const indexFiles = getSearchIndexFiles(manifest, language);
  if (indexFiles.length === 0) {
    const response2 = {
      query: query.trim(),
      language,
      results: [],
      total: 0,
      offset,
      limit
    };
    return jsonResponse2(response2, { cached: false, took: Date.now() - startTime });
  }
  const allResults = [];
  for (const file of indexFiles) {
    try {
      const records = await readSearchIndex(env2, file, {
        query: query.trim(),
        language,
        limit: limit + offset
        // Fetch enough for pagination
      });
      for (const record of records) {
        if (entityType && record.type !== entityType) {
          continue;
        }
        allResults.push({
          id: record.id,
          label: record.label,
          description: record.description,
          type: record.type,
          score: record.popularity ?? 1,
          match: {
            type: "label",
            language: record.language,
            text: record.label
          }
        });
      }
    } catch (error3) {
      console.error(`Error searching index ${file}:`, error3);
    }
  }
  allResults.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  const paginatedResults = allResults.slice(offset, offset + limit);
  const response = {
    query: query.trim(),
    language,
    results: paginatedResults,
    total: allResults.length,
    offset,
    limit
  };
  ctx.waitUntil(
    cacheSet(env2, cacheKey, response, DEFAULT_CACHE_TTLS.search)
  );
  return jsonResponse2(response, {
    cached: false,
    took: Date.now() - startTime
  });
}
__name(handleSearch, "handleSearch");
async function handleAutocomplete(request, env2, ctx) {
  const startTime = Date.now();
  const url = new URL(request.url);
  const query = url.searchParams.get("q") ?? url.searchParams.get("query");
  const language = url.searchParams.get("lang") ?? url.searchParams.get("language") ?? "en";
  const limitParam = url.searchParams.get("limit");
  if (!query || query.trim().length === 0) {
    return errorResponse2({
      code: "MISSING_QUERY",
      message: "Missing required parameter: q (query)"
    }, 400);
  }
  const limit = Math.min(Math.max(parseInt(limitParam ?? "10", 10), 1), 20);
  const cacheKey = autocompleteCacheKey(query, language, limit);
  const cached = await cacheGet(env2, cacheKey);
  if (cached) {
    return jsonResponse2(cached.data, {
      cached: true,
      cacheAge: cached.age,
      took: Date.now() - startTime
    });
  }
  const manifest = await loadManifest(env2);
  if (!manifest) {
    return errorResponse2({
      code: "MANIFEST_UNAVAILABLE",
      message: "Data manifest is not available"
    }, 503);
  }
  const indexFiles = getSearchIndexFiles(manifest, language);
  if (indexFiles.length === 0) {
    const response2 = {
      query: query.trim(),
      language,
      suggestions: []
    };
    return jsonResponse2(response2, { cached: false, took: Date.now() - startTime });
  }
  const suggestions = [];
  const queryLower = query.trim().toLowerCase();
  for (const file of indexFiles) {
    if (suggestions.length >= limit)
      break;
    try {
      const records = await readSearchIndex(env2, file, {
        query: queryLower,
        language,
        limit: limit * 2
        // Fetch extra for better selection
      });
      for (const record of records) {
        if (suggestions.length >= limit)
          break;
        const labelLower = record.labelNormalized?.toLowerCase() ?? record.label.toLowerCase();
        if (labelLower.startsWith(queryLower)) {
          suggestions.push({
            id: record.id,
            label: record.label,
            description: record.description
          });
        }
      }
    } catch (error3) {
      console.error(`Error searching index ${file}:`, error3);
    }
  }
  const response = {
    query: query.trim(),
    language,
    suggestions
  };
  ctx.waitUntil(
    cacheSet(env2, cacheKey, response, 60)
    // 1 minute cache
  );
  return jsonResponse2(response, {
    cached: false,
    took: Date.now() - startTime
  });
}
__name(handleAutocomplete, "handleAutocomplete");
function jsonResponse2(data, meta) {
  const response = {
    success: true,
    data,
    meta: {
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      cached: meta?.cached ?? false,
      cacheAge: meta?.cacheAge,
      took: meta?.took
    }
  };
  return new Response(JSON.stringify(response), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": `public, max-age=${DEFAULT_CACHE_TTLS.search}`
    }
  });
}
__name(jsonResponse2, "jsonResponse");
function errorResponse2(error3, status) {
  const response = {
    success: false,
    error: error3,
    meta: {
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      cached: false
    }
  };
  return new Response(JSON.stringify(response), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-cache"
    }
  });
}
__name(errorResponse2, "errorResponse");

// src/routes/geo.ts
var DEFAULT_RADIUS = 1e4;
var MAX_RADIUS = 1e5;
var DEFAULT_LIMIT = 50;
var MAX_LIMIT = 500;
async function handleGeoNearby(request, env2, ctx) {
  const startTime = Date.now();
  const url = new URL(request.url);
  const latParam = url.searchParams.get("lat") ?? url.searchParams.get("latitude");
  const lngParam = url.searchParams.get("lng") ?? url.searchParams.get("lon") ?? url.searchParams.get("longitude");
  const radiusParam = url.searchParams.get("radius");
  const limitParam = url.searchParams.get("limit");
  const typeParam = url.searchParams.get("type") ?? url.searchParams.get("instanceOf");
  if (!latParam || !lngParam) {
    return errorResponse3({
      code: "MISSING_COORDINATES",
      message: "Missing required parameters: lat, lng"
    }, 400);
  }
  const lat = parseFloat(latParam);
  const lng = parseFloat(lngParam);
  if (isNaN(lat) || lat < -90 || lat > 90) {
    return errorResponse3({
      code: "INVALID_LATITUDE",
      message: "Latitude must be a number between -90 and 90"
    }, 400);
  }
  if (isNaN(lng) || lng < -180 || lng > 180) {
    return errorResponse3({
      code: "INVALID_LONGITUDE",
      message: "Longitude must be a number between -180 and 180"
    }, 400);
  }
  const radius = Math.min(
    Math.max(parseFloat(radiusParam ?? String(DEFAULT_RADIUS)), 100),
    MAX_RADIUS
  );
  const limit = Math.min(
    Math.max(parseInt(limitParam ?? String(DEFAULT_LIMIT), 10), 1),
    MAX_LIMIT
  );
  const cacheKey = geoCacheKey(lat, lng, radius, limit, typeParam ?? void 0);
  const cached = await cacheGet(env2, cacheKey);
  if (cached) {
    return jsonResponse3(cached.data, {
      cached: true,
      cacheAge: cached.age,
      took: Date.now() - startTime
    });
  }
  const bounds = calculateBoundingBox(lat, lng, radius);
  const manifest = await loadManifest(env2);
  if (!manifest) {
    return errorResponse3({
      code: "MANIFEST_UNAVAILABLE",
      message: "Data manifest is not available"
    }, 503);
  }
  const results = await findGeoEntities(env2, manifest, bounds, {
    center: { lat, lng },
    radius,
    limit,
    type: typeParam ?? void 0
  });
  const response = {
    results,
    total: results.length,
    bounds
  };
  ctx.waitUntil(
    cacheSet(env2, cacheKey, response, DEFAULT_CACHE_TTLS.geo)
  );
  return jsonResponse3(response, {
    cached: false,
    took: Date.now() - startTime
  });
}
__name(handleGeoNearby, "handleGeoNearby");
async function handleGeoWithin(request, env2, ctx) {
  const startTime = Date.now();
  const url = new URL(request.url);
  const boundsParam = url.searchParams.get("bounds");
  let minLat, maxLat, minLng, maxLng;
  if (boundsParam) {
    const parts = boundsParam.split(",").map((p) => parseFloat(p.trim()));
    if (parts.length !== 4 || parts.some(isNaN)) {
      return errorResponse3({
        code: "INVALID_BOUNDS",
        message: "Bounds must be in format: minLat,minLng,maxLat,maxLng"
      }, 400);
    }
    [minLat, minLng, maxLat, maxLng] = parts;
  } else {
    const minLatParam = url.searchParams.get("minLat");
    const maxLatParam = url.searchParams.get("maxLat");
    const minLngParam = url.searchParams.get("minLng") ?? url.searchParams.get("minLon");
    const maxLngParam = url.searchParams.get("maxLng") ?? url.searchParams.get("maxLon");
    if (!minLatParam || !maxLatParam || !minLngParam || !maxLngParam) {
      return errorResponse3({
        code: "MISSING_BOUNDS",
        message: "Missing required parameters: bounds or (minLat, maxLat, minLng, maxLng)"
      }, 400);
    }
    minLat = parseFloat(minLatParam);
    maxLat = parseFloat(maxLatParam);
    minLng = parseFloat(minLngParam);
    maxLng = parseFloat(maxLngParam);
  }
  if (isNaN(minLat) || isNaN(maxLat) || isNaN(minLng) || isNaN(maxLng)) {
    return errorResponse3({
      code: "INVALID_BOUNDS",
      message: "All bounds values must be valid numbers"
    }, 400);
  }
  if (minLat >= maxLat || minLng >= maxLng) {
    return errorResponse3({
      code: "INVALID_BOUNDS_RANGE",
      message: "min values must be less than max values"
    }, 400);
  }
  if (minLat < -90 || maxLat > 90 || minLng < -180 || maxLng > 180) {
    return errorResponse3({
      code: "BOUNDS_OUT_OF_RANGE",
      message: "Coordinates out of valid range"
    }, 400);
  }
  const limitParam = url.searchParams.get("limit");
  const typeParam = url.searchParams.get("type") ?? url.searchParams.get("instanceOf");
  const limit = Math.min(
    Math.max(parseInt(limitParam ?? String(DEFAULT_LIMIT), 10), 1),
    MAX_LIMIT
  );
  const cacheKey = geoBoundsCacheKey(minLat, maxLat, minLng, maxLng, limit, typeParam ?? void 0);
  const cached = await cacheGet(env2, cacheKey);
  if (cached) {
    return jsonResponse3(cached.data, {
      cached: true,
      cacheAge: cached.age,
      took: Date.now() - startTime
    });
  }
  const manifest = await loadManifest(env2);
  if (!manifest) {
    return errorResponse3({
      code: "MANIFEST_UNAVAILABLE",
      message: "Data manifest is not available"
    }, 503);
  }
  const bounds = { minLat, maxLat, minLng, maxLng };
  const results = await findGeoEntities(env2, manifest, bounds, {
    limit,
    type: typeParam ?? void 0
  });
  const response = {
    results,
    total: results.length,
    bounds
  };
  ctx.waitUntil(
    cacheSet(env2, cacheKey, response, DEFAULT_CACHE_TTLS.geo)
  );
  return jsonResponse3(response, {
    cached: false,
    took: Date.now() - startTime
  });
}
__name(handleGeoWithin, "handleGeoWithin");
function calculateBoundingBox(lat, lng, radiusMeters) {
  const latDelta = radiusMeters / 111e3;
  const lngDelta = radiusMeters / (111e3 * Math.cos(lat * Math.PI / 180));
  return {
    minLat: Math.max(-90, lat - latDelta),
    maxLat: Math.min(90, lat + latDelta),
    minLng: Math.max(-180, lng - lngDelta),
    maxLng: Math.min(180, lng + lngDelta)
  };
}
__name(calculateBoundingBox, "calculateBoundingBox");
function calculateDistance(lat1, lng1, lat2, lng2) {
  const R = 6371e3;
  const phi1 = lat1 * Math.PI / 180;
  const phi2 = lat2 * Math.PI / 180;
  const deltaPhi = (lat2 - lat1) * Math.PI / 180;
  const deltaLambda = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) + Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}
__name(calculateDistance, "calculateDistance");
function encodeGeohash(lat, lng, precision = 5) {
  const base32 = "0123456789bcdefghjkmnpqrstuvwxyz";
  let latMin = -90, latMax = 90;
  let lngMin = -180, lngMax = 180;
  let hash = "";
  let bit = 0;
  let ch = 0;
  let isLng = true;
  while (hash.length < precision) {
    if (isLng) {
      const mid = (lngMin + lngMax) / 2;
      if (lng >= mid) {
        ch |= 1 << 4 - bit;
        lngMin = mid;
      } else {
        lngMax = mid;
      }
    } else {
      const mid = (latMin + latMax) / 2;
      if (lat >= mid) {
        ch |= 1 << 4 - bit;
        latMin = mid;
      } else {
        latMax = mid;
      }
    }
    isLng = !isLng;
    bit++;
    if (bit === 5) {
      hash += base32[ch];
      bit = 0;
      ch = 0;
    }
  }
  return hash;
}
__name(encodeGeohash, "encodeGeohash");
async function findGeoEntities(env2, manifest, bounds, options) {
  const results = [];
  const centerLat = options.center?.lat ?? (bounds.minLat + bounds.maxLat) / 2;
  const centerLng = options.center?.lng ?? (bounds.minLng + bounds.maxLng) / 2;
  const geohash = encodeGeohash(centerLat, centerLng, 3);
  const geoFile = getGeoIndexFile(manifest, geohash);
  if (!geoFile) {
    console.warn("No geo index file found for geohash:", geohash);
    return results;
  }
  try {
    const records = await readGeoIndex(env2, geoFile, {
      bounds,
      limit: options.limit * 2
      // Fetch extra for filtering
    });
    for (const record of records) {
      if (options.type) {
        const instanceOf = safeJsonParse2(record.instanceOf, []);
        if (!instanceOf.includes(options.type)) {
          continue;
        }
      }
      let distance;
      if (options.center && options.radius) {
        distance = calculateDistance(
          options.center.lat,
          options.center.lng,
          record.latitude,
          record.longitude
        );
        if (distance > options.radius) {
          continue;
        }
      }
      results.push({
        id: record.id,
        label: record.label,
        description: null,
        // Not stored in geo index
        latitude: record.latitude,
        longitude: record.longitude,
        distance,
        instanceOf: safeJsonParse2(record.instanceOf, [])
      });
      if (results.length >= options.limit) {
        break;
      }
    }
  } catch (error3) {
    console.error(`Error reading geo index ${geoFile}:`, error3);
  }
  if (options.center) {
    results.sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0));
  }
  return results.slice(0, options.limit);
}
__name(findGeoEntities, "findGeoEntities");
function safeJsonParse2(json, fallback) {
  if (!json)
    return fallback;
  try {
    return JSON.parse(json);
  } catch {
    return fallback;
  }
}
__name(safeJsonParse2, "safeJsonParse");
function jsonResponse3(data, meta) {
  const response = {
    success: true,
    data,
    meta: {
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      cached: meta?.cached ?? false,
      cacheAge: meta?.cacheAge,
      took: meta?.took
    }
  };
  return new Response(JSON.stringify(response), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": `public, max-age=${DEFAULT_CACHE_TTLS.geo}`
    }
  });
}
__name(jsonResponse3, "jsonResponse");
function errorResponse3(error3, status) {
  const response = {
    success: false,
    error: error3,
    meta: {
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      cached: false
    }
  };
  return new Response(JSON.stringify(response), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-cache"
    }
  });
}
__name(errorResponse3, "errorResponse");

// src/routes/lookup.ts
var EXTERNAL_ID_PROPERTIES = {
  // Media & Entertainment
  imdb: "P345",
  // IMDb ID
  spotify: "P1902",
  // Spotify artist ID
  musicbrainz: "P434",
  // MusicBrainz artist ID
  discogs: "P1953",
  // Discogs artist ID
  rottentomatoes: "P1258",
  // Rotten Tomatoes ID
  tmdb: "P4947",
  // TMDB movie ID
  tvdb: "P4835",
  // TheTVDB series ID
  // Social Media
  twitter: "P2002",
  // Twitter/X username
  instagram: "P2003",
  // Instagram username
  facebook: "P2013",
  // Facebook page ID
  youtube: "P2397",
  // YouTube channel ID
  tiktok: "P7085",
  // TikTok username
  // Academic
  orcid: "P496",
  // ORCID iD
  doi: "P356",
  // DOI
  pubmed: "P698",
  // PubMed ID
  arxiv: "P818",
  // arXiv ID
  // Business & Organizations
  lei: "P1278",
  // Legal Entity Identifier
  duns: "P2771",
  // D-U-N-S number
  sec: "P5531",
  // SEC CIK number
  // Geographic
  geonames: "P1566",
  // GeoNames ID
  osm: "P402",
  // OpenStreetMap relation ID
  fips: "P774",
  // FIPS code
  // Other
  isbn: "P212",
  // ISBN-13
  issn: "P236",
  // ISSN
  viaf: "P214",
  // VIAF ID
  isni: "P213",
  // ISNI
  gnd: "P227",
  // GND ID
  loc: "P244"
  // Library of Congress authority ID
};
async function handleLookup(property, value, request, env2, ctx) {
  const startTime = Date.now();
  const url = new URL(request.url);
  const includeEntity = url.searchParams.get("include") === "entity";
  const propertyId = resolvePropertyId(property);
  if (!propertyId) {
    return errorResponse4({
      code: "INVALID_PROPERTY",
      message: `Invalid property: ${property}. Use a P-number (e.g., P345) or known alias (e.g., imdb)`,
      details: {
        knownAliases: Object.keys(EXTERNAL_ID_PROPERTIES)
      }
    }, 400);
  }
  if (!value || value.trim().length === 0) {
    return errorResponse4({
      code: "MISSING_VALUE",
      message: "Missing required parameter: value"
    }, 400);
  }
  const cacheKey = lookupCacheKey(propertyId, value);
  const cached = await cacheGet(env2, cacheKey);
  if (cached) {
    if (includeEntity && cached.data.entityId && !cached.data.entity) {
      const entity = await fetchEntityById(cached.data.entityId, env2, ctx);
      if (entity) {
        const response2 = { ...cached.data, entity };
        return jsonResponse4(response2, {
          cached: true,
          cacheAge: cached.age,
          took: Date.now() - startTime
        });
      }
    }
    return jsonResponse4(cached.data, {
      cached: true,
      cacheAge: cached.age,
      took: Date.now() - startTime
    });
  }
  const manifest = await loadManifest(env2);
  if (!manifest) {
    return errorResponse4({
      code: "MANIFEST_UNAVAILABLE",
      message: "Data manifest is not available"
    }, 503);
  }
  const entityId = await lookupExternalId(propertyId, value.trim(), env2, manifest);
  const response = {
    property: propertyId,
    value: value.trim(),
    entityId
  };
  if (includeEntity && entityId) {
    const entity = await fetchEntityById(entityId, env2, ctx);
    if (entity) {
      response.entity = entity;
    }
  }
  ctx.waitUntil(
    cacheSet(env2, cacheKey, response, DEFAULT_CACHE_TTLS.entity)
  );
  return jsonResponse4(response, {
    cached: false,
    took: Date.now() - startTime
  });
}
__name(handleLookup, "handleLookup");
function resolvePropertyId(property) {
  if (/^P\d+$/.test(property)) {
    return property;
  }
  const alias = property.toLowerCase();
  return EXTERNAL_ID_PROPERTIES[alias] ?? null;
}
__name(resolvePropertyId, "resolvePropertyId");
async function lookupExternalId(propertyId, value, env2, manifest) {
  const indexFile = getExternalIdFile(manifest, propertyId);
  if (!indexFile) {
    console.warn(`No external ID index for property ${propertyId}`);
    return null;
  }
  try {
    const record = await readExternalIdIndex(env2, indexFile, propertyId, value);
    return record?.entityId ?? null;
  } catch (error3) {
    console.error(`Error looking up external ID ${propertyId}:${value}:`, error3);
    return null;
  }
}
__name(lookupExternalId, "lookupExternalId");
async function fetchEntityById(entityId, env2, ctx) {
  const cacheKey = entityCacheKey(entityId);
  const cached = await cacheGet(env2, cacheKey);
  if (cached) {
    return cached.data;
  }
  const manifest = await loadManifest(env2);
  if (!manifest)
    return null;
  const files = getFilesForEntityId(manifest, entityId);
  for (const file of files) {
    try {
      const flat = await findEntityInParquet(env2, file, entityId);
      if (flat) {
        const entity = flatEntityToWikidata(flat);
        ctx.waitUntil(
          cacheSet(env2, cacheKey, entity, DEFAULT_CACHE_TTLS.entity)
        );
        return entity;
      }
    } catch (error3) {
      console.error(`Error fetching entity ${entityId} from ${file}:`, error3);
    }
  }
  return null;
}
__name(fetchEntityById, "fetchEntityById");
function jsonResponse4(data, meta) {
  const response = {
    success: true,
    data,
    meta: {
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      cached: meta?.cached ?? false,
      cacheAge: meta?.cacheAge,
      took: meta?.took
    }
  };
  return new Response(JSON.stringify(response), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": `public, max-age=${DEFAULT_CACHE_TTLS.entity}`
    }
  });
}
__name(jsonResponse4, "jsonResponse");
function errorResponse4(error3, status) {
  const response = {
    success: false,
    error: error3,
    meta: {
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      cached: false
    }
  };
  return new Response(JSON.stringify(response), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-cache"
    }
  });
}
__name(errorResponse4, "errorResponse");

// src/routes/related.ts
async function handleTypeInstances(typeId, request, env2, ctx) {
  const startTime = Date.now();
  const url = new URL(request.url);
  if (!isValidEntityId(typeId)) {
    return errorResponse5({
      code: "INVALID_TYPE_ID",
      message: `Invalid type ID: ${typeId}. Expected format: Q[number]`
    }, 400);
  }
  const limitParam = url.searchParams.get("limit");
  const offsetParam = url.searchParams.get("offset");
  const limit = Math.min(Math.max(parseInt(limitParam ?? "50", 10), 1), 100);
  const offset = Math.max(parseInt(offsetParam ?? "0", 10), 0);
  const cacheKey = typesCacheKey(typeId, limit, offset);
  const cached = await cacheGet(env2, cacheKey);
  if (cached) {
    return jsonResponse5(cached.data, {
      cached: true,
      cacheAge: cached.age,
      took: Date.now() - startTime
    });
  }
  const manifest = await loadManifest(env2);
  if (!manifest) {
    return errorResponse5({
      code: "MANIFEST_UNAVAILABLE",
      message: "Data manifest is not available"
    }, 503);
  }
  let typeLabel;
  const typeEntityCacheKey = entityCacheKey(typeId);
  const typeCached = await cacheGet(env2, typeEntityCacheKey);
  if (typeCached) {
    typeLabel = getLabel(typeCached.data, "en") ?? void 0;
  }
  const instanceFiles = getTypeInstanceFiles(manifest, typeId);
  if (instanceFiles.length === 0) {
    const response2 = {
      typeId,
      typeLabel,
      instances: [],
      total: 0,
      offset,
      limit
    };
    return jsonResponse5(response2, { cached: false, took: Date.now() - startTime });
  }
  const instances = [];
  let total = 0;
  for (const file of instanceFiles) {
    try {
      const rows = await readParquetRows(env2, file, {
        columns: ["id", "label", "description"],
        limit: limit + offset
        // Fetch enough for pagination
      });
      for (const row of rows) {
        total++;
        if (total <= offset)
          continue;
        if (instances.length >= limit)
          break;
        instances.push({
          id: row.id,
          label: row.label,
          description: row.description
        });
      }
      if (instances.length >= limit)
        break;
    } catch (error3) {
      console.error(`Error reading type instances from ${file}:`, error3);
    }
  }
  const response = {
    typeId,
    typeLabel,
    instances,
    total,
    offset,
    limit
  };
  ctx.waitUntil(
    cacheSet(env2, cacheKey, response, DEFAULT_CACHE_TTLS.types)
  );
  return jsonResponse5(response, {
    cached: false,
    took: Date.now() - startTime
  });
}
__name(handleTypeInstances, "handleTypeInstances");
async function handleRelated(entityId, property, request, env2, ctx) {
  const startTime = Date.now();
  const url = new URL(request.url);
  if (!isValidEntityId(entityId)) {
    return errorResponse5({
      code: "INVALID_ENTITY_ID",
      message: `Invalid entity ID: ${entityId}`
    }, 400);
  }
  if (!property.match(/^P\d+$/)) {
    return errorResponse5({
      code: "INVALID_PROPERTY_ID",
      message: `Invalid property ID: ${property}. Expected format: P[number]`
    }, 400);
  }
  const directionParam = url.searchParams.get("direction") ?? "forward";
  const limitParam = url.searchParams.get("limit");
  if (directionParam !== "forward" && directionParam !== "reverse") {
    return errorResponse5({
      code: "INVALID_DIRECTION",
      message: `Invalid direction: ${directionParam}. Must be 'forward' or 'reverse'`
    }, 400);
  }
  const direction = directionParam;
  const limit = Math.min(Math.max(parseInt(limitParam ?? "20", 10), 1), 100);
  const cacheKey = relatedCacheKey(entityId, property, direction, limit);
  const cached = await cacheGet(env2, cacheKey);
  if (cached) {
    return jsonResponse5(cached.data, {
      cached: true,
      cacheAge: cached.age,
      took: Date.now() - startTime
    });
  }
  const manifest = await loadManifest(env2);
  if (!manifest) {
    return errorResponse5({
      code: "MANIFEST_UNAVAILABLE",
      message: "Data manifest is not available"
    }, 503);
  }
  const entity = await getEntity(entityId, env2, ctx, manifest);
  if (!entity) {
    return errorResponse5({
      code: "ENTITY_NOT_FOUND",
      message: `Entity ${entityId} not found`
    }, 404);
  }
  let propertyLabel;
  const propEntity = await getEntity(property, env2, ctx, manifest);
  if (propEntity) {
    propertyLabel = getLabel(propEntity, "en") ?? void 0;
  }
  const related = [];
  if (direction === "forward") {
    const claims = entity.claims[property] ?? [];
    for (const claim of claims) {
      if (related.length >= limit)
        break;
      const datavalue = claim.mainsnak.datavalue;
      if (!datavalue || datavalue.type !== "wikibase-entityid")
        continue;
      const relatedId = datavalue.value.id;
      const relatedEntity = await getEntity(relatedId, env2, ctx, manifest);
      related.push({
        id: relatedId,
        label: relatedEntity ? getLabel(relatedEntity, "en") : null,
        description: relatedEntity?.descriptions?.en?.value ?? null
      });
    }
  } else {
    console.warn(`Reverse lookup for ${entityId} via ${property} not implemented without index`);
  }
  const response = {
    entityId,
    property,
    propertyLabel,
    direction,
    related,
    total: related.length
  };
  ctx.waitUntil(
    cacheSet(env2, cacheKey, response, DEFAULT_CACHE_TTLS.entity)
  );
  return jsonResponse5(response, {
    cached: false,
    took: Date.now() - startTime
  });
}
__name(handleRelated, "handleRelated");
async function getEntity(entityId, env2, ctx, manifest) {
  const cacheKey = entityCacheKey(entityId);
  const cached = await cacheGet(env2, cacheKey);
  if (cached) {
    return cached.data;
  }
  const files = getFilesForEntityId(manifest, entityId);
  for (const file of files) {
    try {
      const flat = await findEntityInParquet(env2, file, entityId);
      if (flat) {
        const entity = flatEntityToWikidata(flat);
        ctx.waitUntil(
          cacheSet(env2, cacheKey, entity, DEFAULT_CACHE_TTLS.entity)
        );
        return entity;
      }
    } catch (error3) {
      console.error(`Error fetching entity ${entityId} from ${file}:`, error3);
    }
  }
  return null;
}
__name(getEntity, "getEntity");
function jsonResponse5(data, meta) {
  const response = {
    success: true,
    data,
    meta: {
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      cached: meta?.cached ?? false,
      cacheAge: meta?.cacheAge,
      took: meta?.took
    }
  };
  return new Response(JSON.stringify(response), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": `public, max-age=${DEFAULT_CACHE_TTLS.types}`
    }
  });
}
__name(jsonResponse5, "jsonResponse");
function errorResponse5(error3, status) {
  const response = {
    success: false,
    error: error3,
    meta: {
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      cached: false
    }
  };
  return new Response(JSON.stringify(response), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-cache"
    }
  });
}
__name(errorResponse5, "errorResponse");

// src/routes/query.ts
async function handleQuery(request, env2, ctx) {
  const startTime = Date.now();
  let queryRequest;
  try {
    queryRequest = await request.json();
  } catch {
    return errorResponse6({
      code: "INVALID_JSON",
      message: "Request body must be valid JSON"
    }, 400);
  }
  const limit = Math.min(Math.max(queryRequest.limit ?? 20, 1), 100);
  const offset = Math.max(queryRequest.offset ?? 0, 0);
  const language = queryRequest.language ?? "en";
  const manifest = await loadManifest(env2);
  if (!manifest) {
    return errorResponse6({
      code: "MANIFEST_UNAVAILABLE",
      message: "Data manifest is not available"
    }, 503);
  }
  const partitions = determinePartitions(queryRequest.filter);
  const allResults = [];
  let totalScanned = 0;
  for (const partition of partitions) {
    const partitionManifest = manifest.partitions[partition];
    if (!partitionManifest)
      continue;
    const files = partitionManifest.files.slice(0, 5);
    for (const file of files) {
      try {
        const rows = await readParquetRows(env2, file, {
          columns: queryRequest.select ?? void 0,
          limit: (limit + offset) * 2
          // Fetch extra for filtering
        });
        for (const row of rows) {
          totalScanned++;
          if (queryRequest.filter && !matchesFilter(row, queryRequest.filter)) {
            continue;
          }
          const entity = flatEntityToWikidata(row);
          allResults.push(entity);
          if (allResults.length >= (limit + offset) * 3) {
            break;
          }
        }
        if (allResults.length >= (limit + offset) * 3) {
          break;
        }
      } catch (error3) {
        console.error(`Error querying ${file}:`, error3);
      }
    }
    if (allResults.length >= (limit + offset) * 3) {
      break;
    }
  }
  if (queryRequest.sort && queryRequest.sort.length > 0) {
    sortResults(allResults, queryRequest.sort, language);
  }
  const paginatedResults = allResults.slice(offset, offset + limit);
  const response = {
    results: paginatedResults,
    total: allResults.length,
    offset,
    limit
  };
  return jsonResponse6(response, {
    cached: false,
    took: Date.now() - startTime
  });
}
__name(handleQuery, "handleQuery");
function determinePartitions(filter) {
  if (!filter) {
    return ["humans", "places", "organizations", "works", "general"];
  }
  if (filter.instanceOf) {
    const types = Array.isArray(filter.instanceOf) ? filter.instanceOf : [filter.instanceOf];
    const partitions = /* @__PURE__ */ new Set();
    for (const typeId of types) {
      const partition = getPartitionForType(typeId);
      partitions.add(partition);
    }
    return Array.from(partitions);
  }
  return ["humans", "places", "organizations", "works", "general"];
}
__name(determinePartitions, "determinePartitions");
function matchesFilter(row, filter) {
  if (filter.type) {
    const rowType = row.id.startsWith("P") ? "property" : row.id.startsWith("L") ? "lexeme" : "item";
    if (rowType !== filter.type) {
      return false;
    }
  }
  if (filter.instanceOf) {
    const types = safeJsonParse3(row.types, []);
    const requiredTypes = Array.isArray(filter.instanceOf) ? filter.instanceOf : [filter.instanceOf];
    if (!requiredTypes.some((t) => types.includes(t))) {
      return false;
    }
  }
  if (filter.hasProperty) {
    const claims = safeJsonParse3(row.claims, {});
    const requiredProps = Array.isArray(filter.hasProperty) ? filter.hasProperty : [filter.hasProperty];
    for (const prop of requiredProps) {
      if (!claims[prop]) {
        return false;
      }
    }
  }
  if (filter.claims) {
    const claims = safeJsonParse3(row.claims, {});
    for (const [property, expectedValue] of Object.entries(filter.claims)) {
      const propertyClaims = claims[property];
      if (!propertyClaims) {
        return false;
      }
      const hasMatchingValue = propertyClaims.some((claim) => {
        const claimObj = claim;
        const mainsnak = claimObj?.mainsnak;
        const datavalue = mainsnak?.datavalue;
        if (!datavalue)
          return false;
        if (datavalue.type === "wikibase-entityid") {
          const value = datavalue.value;
          return value?.id === expectedValue;
        }
        if (datavalue.type === "string") {
          return datavalue.value === expectedValue;
        }
        return false;
      });
      if (!hasMatchingValue) {
        return false;
      }
    }
  }
  if (filter.search) {
    const searchLower = filter.search.toLowerCase();
    const label = row.label?.toLowerCase() ?? "";
    const description = row.description?.toLowerCase() ?? "";
    if (!label.includes(searchLower) && !description.includes(searchLower)) {
      return false;
    }
  }
  return true;
}
__name(matchesFilter, "matchesFilter");
function sortResults(results, sort, language) {
  results.sort((a, b) => {
    for (const sortSpec of sort) {
      const comparison = compareEntities(a, b, sortSpec.field, language);
      if (comparison !== 0) {
        return sortSpec.order === "desc" ? -comparison : comparison;
      }
    }
    return 0;
  });
}
__name(sortResults, "sortResults");
function compareEntities(a, b, field, language) {
  let valueA = null;
  let valueB = null;
  switch (field) {
    case "id":
      valueA = a.id;
      valueB = b.id;
      break;
    case "label":
      valueA = a.labels?.[language]?.value ?? a.labels?.en?.value ?? null;
      valueB = b.labels?.[language]?.value ?? b.labels?.en?.value ?? null;
      break;
    case "description":
      valueA = a.descriptions?.[language]?.value ?? a.descriptions?.en?.value ?? null;
      valueB = b.descriptions?.[language]?.value ?? b.descriptions?.en?.value ?? null;
      break;
    case "modified":
      valueA = a.modified ?? null;
      valueB = b.modified ?? null;
      break;
    default:
      if (field.startsWith("P")) {
        const claimsA = a.claims[field];
        const claimsB = b.claims[field];
        valueA = claimsA?.[0]?.mainsnak?.datavalue?.value?.toString() ?? null;
        valueB = claimsB?.[0]?.mainsnak?.datavalue?.value?.toString() ?? null;
      }
  }
  if (valueA === null && valueB === null)
    return 0;
  if (valueA === null)
    return 1;
  if (valueB === null)
    return -1;
  if (typeof valueA === "number" && typeof valueB === "number") {
    return valueA - valueB;
  }
  return String(valueA).localeCompare(String(valueB));
}
__name(compareEntities, "compareEntities");
function safeJsonParse3(json, fallback) {
  if (!json)
    return fallback;
  try {
    return JSON.parse(json);
  } catch {
    return fallback;
  }
}
__name(safeJsonParse3, "safeJsonParse");
function jsonResponse6(data, meta) {
  const response = {
    success: true,
    data,
    meta: {
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      cached: meta?.cached ?? false,
      cacheAge: meta?.cacheAge,
      took: meta?.took
    }
  };
  return new Response(JSON.stringify(response), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-cache"
      // Complex queries shouldn't be cached
    }
  });
}
__name(jsonResponse6, "jsonResponse");
function errorResponse6(error3, status) {
  const response = {
    success: false,
    error: error3,
    meta: {
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      cached: false
    }
  };
  return new Response(JSON.stringify(response), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-cache"
    }
  });
}
__name(errorResponse6, "errorResponse");

// src/index.ts
var VERSION = "0.1.0";
var CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Requested-With",
  "Access-Control-Max-Age": "86400"
};
function handleOptions() {
  return new Response(null, {
    status: 204,
    headers: CORS_HEADERS
  });
}
__name(handleOptions, "handleOptions");
function withCors(response) {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(CORS_HEADERS)) {
    headers.set(key, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}
__name(withCors, "withCors");
function errorResponse7(error3, status) {
  const response = {
    success: false,
    error: error3,
    meta: {
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      cached: false
    }
  };
  return new Response(JSON.stringify(response), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-cache"
    }
  });
}
__name(errorResponse7, "errorResponse");
function parseRoute(pathname) {
  const parts = pathname.replace(/^\/|\/$/g, "").split("/").filter(Boolean);
  if (parts.length === 0) {
    return { route: "root", params: {} };
  }
  if (parts[0] === "health") {
    return { route: "health", params: {} };
  }
  if (parts[0] === "manifest") {
    return { route: "manifest", params: {} };
  }
  if (parts[0] === "entity" && parts.length >= 2) {
    const qid = parts[1];
    if (parts.length === 2) {
      return { route: "entity.get", params: { qid } };
    }
    if (parts[2] === "claims" && parts.length >= 4) {
      return { route: "entity.claims", params: { qid, property: parts[3] } };
    }
  }
  if (parts[0] === "entities") {
    return { route: "entities.get", params: {} };
  }
  if (parts[0] === "search") {
    return { route: "search", params: {} };
  }
  if (parts[0] === "autocomplete") {
    return { route: "autocomplete", params: {} };
  }
  if (parts[0] === "lookup" && parts.length >= 3) {
    return {
      route: "lookup",
      params: { property: parts[1], value: parts.slice(2).join("/") }
    };
  }
  if (parts[0] === "geo") {
    if (parts[1] === "nearby") {
      return { route: "geo.nearby", params: {} };
    }
    if (parts[1] === "within") {
      return { route: "geo.within", params: {} };
    }
  }
  if (parts[0] === "types" && parts.length >= 3 && parts[2] === "instances") {
    return { route: "types.instances", params: { qid: parts[1] } };
  }
  if (parts[0] === "related" && parts.length >= 3) {
    return { route: "related", params: { qid: parts[1], property: parts[2] } };
  }
  if (parts[0] === "query") {
    return { route: "query", params: {} };
  }
  return { route: "not_found", params: {} };
}
__name(parseRoute, "parseRoute");
async function handleHealth(env2) {
  const startTime = Date.now();
  const [manifestOk, cacheOk] = await Promise.all([
    checkManifestHealth(env2),
    checkCacheHealth(env2)
  ]);
  const allOk = manifestOk && cacheOk;
  const response = {
    status: allOk ? "ok" : "degraded",
    version: VERSION,
    environment: env2.ENVIRONMENT,
    timestamp: (/* @__PURE__ */ new Date()).toISOString(),
    checks: {
      assets: manifestOk,
      // If manifest loads, assets are working
      cache: cacheOk,
      manifest: manifestOk
    }
  };
  const apiResponse = {
    success: true,
    data: response,
    meta: {
      timestamp: response.timestamp,
      cached: false,
      took: Date.now() - startTime
    }
  };
  return new Response(JSON.stringify(apiResponse), {
    status: allOk ? 200 : 503,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-cache"
    }
  });
}
__name(handleHealth, "handleHealth");
async function handleManifest(env2) {
  const startTime = Date.now();
  const manifest = await loadManifest(env2);
  if (!manifest) {
    return errorResponse7({
      code: "MANIFEST_UNAVAILABLE",
      message: "Data manifest is not available"
    }, 503);
  }
  const partitionStats = getPartitionStats(manifest);
  const response = {
    version: manifest.version,
    generatedAt: manifest.generatedAt,
    totalEntities: manifest.totalEntities,
    totalSizeBytes: manifest.totalSizeBytes,
    totalFiles: manifest.totalFiles,
    partitions: partitionStats
  };
  const apiResponse = {
    success: true,
    data: response,
    meta: {
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      cached: false,
      took: Date.now() - startTime
    }
  };
  return new Response(JSON.stringify(apiResponse), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": `public, max-age=${DEFAULT_CACHE_TTLS.manifest}`
    }
  });
}
__name(handleManifest, "handleManifest");
function handleRoot() {
  const apiInfo = {
    name: "wiki.org.ai",
    version: VERSION,
    description: "Wikidata API powered by ParqueDB and Cloudflare Workers",
    documentation: "https://wiki.org.ai/docs",
    endpoints: {
      entity: {
        "GET /entity/:qid": "Get entity by QID",
        "GET /entity/:qid/claims/:property": "Get specific claims for an entity",
        "GET /entities?ids=Q1,Q2,Q3": "Batch entity lookup (max 50)"
      },
      search: {
        "GET /search?q=&lang=&type=&limit=": "Search entities by label",
        "GET /autocomplete?q=&lang=&limit=": "Autocomplete suggestions"
      },
      lookup: {
        "GET /lookup/:property/:value": "Lookup by external ID (e.g., /lookup/P345/tt0111161)"
      },
      geo: {
        "GET /geo/nearby?lat=&lng=&radius=": "Find entities near a point",
        "GET /geo/within?bounds=": "Find entities in bounding box"
      },
      types: {
        "GET /types/:qid/instances?limit=": "Get instances of a type"
      },
      related: {
        "GET /related/:qid/:property": "Get related entities"
      },
      query: {
        "POST /query": "Execute complex query (JSON body)"
      },
      system: {
        "GET /health": "Health check",
        "GET /manifest": "Data manifest and version info"
      }
    },
    externalIdAliases: {
      imdb: "P345",
      spotify: "P1902",
      twitter: "P2002",
      orcid: "P496",
      geonames: "P1566"
    }
  };
  const response = {
    success: true,
    data: apiInfo,
    meta: {
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      cached: false
    }
  };
  return new Response(JSON.stringify(response, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=3600"
    }
  });
}
__name(handleRoot, "handleRoot");
async function checkRateLimit(env2, request) {
  if (!env2.RATE_LIMITER) {
    return { allowed: true };
  }
  const clientIP = request.headers.get("CF-Connecting-IP") ?? "unknown";
  const key = `ratelimit:${clientIP}`;
  try {
    const result = await env2.RATE_LIMITER.limit({ key });
    return { allowed: result.success };
  } catch {
    return { allowed: true };
  }
}
__name(checkRateLimit, "checkRateLimit");
var src_default = {
  async fetch(request, env2, ctx) {
    if (request.method === "OPTIONS") {
      return handleOptions();
    }
    const rateLimit = await checkRateLimit(env2, request);
    if (!rateLimit.allowed) {
      return withCors(
        errorResponse7({
          code: "RATE_LIMITED",
          message: "Too many requests. Please try again later."
        }, 429)
      );
    }
    const url = new URL(request.url);
    const { route, params } = parseRoute(url.pathname);
    try {
      let response;
      switch (route) {
        case "entity.get":
          if (request.method !== "GET") {
            return withCors(errorResponse7({ code: "METHOD_NOT_ALLOWED", message: "Method not allowed" }, 405));
          }
          response = await handleGetEntity(params.qid, env2, ctx);
          break;
        case "entity.claims":
          if (request.method !== "GET") {
            return withCors(errorResponse7({ code: "METHOD_NOT_ALLOWED", message: "Method not allowed" }, 405));
          }
          response = await handleGetEntityClaims(params.qid, params.property, env2, ctx);
          break;
        case "entities.get":
          if (request.method !== "GET") {
            return withCors(errorResponse7({ code: "METHOD_NOT_ALLOWED", message: "Method not allowed" }, 405));
          }
          response = await handleGetEntities(request, env2, ctx);
          break;
        case "search":
          if (request.method !== "GET") {
            return withCors(errorResponse7({ code: "METHOD_NOT_ALLOWED", message: "Method not allowed" }, 405));
          }
          response = await handleSearch(request, env2, ctx);
          break;
        case "autocomplete":
          if (request.method !== "GET") {
            return withCors(errorResponse7({ code: "METHOD_NOT_ALLOWED", message: "Method not allowed" }, 405));
          }
          response = await handleAutocomplete(request, env2, ctx);
          break;
        case "lookup":
          if (request.method !== "GET") {
            return withCors(errorResponse7({ code: "METHOD_NOT_ALLOWED", message: "Method not allowed" }, 405));
          }
          response = await handleLookup(params.property, params.value, request, env2, ctx);
          break;
        case "geo.nearby":
          if (request.method !== "GET") {
            return withCors(errorResponse7({ code: "METHOD_NOT_ALLOWED", message: "Method not allowed" }, 405));
          }
          response = await handleGeoNearby(request, env2, ctx);
          break;
        case "geo.within":
          if (request.method !== "GET") {
            return withCors(errorResponse7({ code: "METHOD_NOT_ALLOWED", message: "Method not allowed" }, 405));
          }
          response = await handleGeoWithin(request, env2, ctx);
          break;
        case "types.instances":
          if (request.method !== "GET") {
            return withCors(errorResponse7({ code: "METHOD_NOT_ALLOWED", message: "Method not allowed" }, 405));
          }
          response = await handleTypeInstances(params.qid, request, env2, ctx);
          break;
        case "related":
          if (request.method !== "GET") {
            return withCors(errorResponse7({ code: "METHOD_NOT_ALLOWED", message: "Method not allowed" }, 405));
          }
          response = await handleRelated(params.qid, params.property, request, env2, ctx);
          break;
        case "query":
          if (request.method !== "POST") {
            return withCors(errorResponse7({ code: "METHOD_NOT_ALLOWED", message: "Method not allowed. Use POST." }, 405));
          }
          response = await handleQuery(request, env2, ctx);
          break;
        case "health":
          response = await handleHealth(env2);
          break;
        case "manifest":
          response = await handleManifest(env2);
          break;
        case "root":
          response = handleRoot();
          break;
        default:
          response = errorResponse7({
            code: "NOT_FOUND",
            message: `Endpoint not found: ${url.pathname}`
          }, 404);
      }
      return withCors(response);
    } catch (error3) {
      console.error("Unhandled error:", error3);
      return withCors(
        errorResponse7({
          code: "INTERNAL_ERROR",
          message: "An internal error occurred",
          details: env2.ENVIRONMENT === "development" ? { error: String(error3) } : void 0
        }, 500)
      );
    }
  }
};
export {
  src_default as default
};
//# sourceMappingURL=index.js.map

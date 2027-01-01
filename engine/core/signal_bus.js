// @ts-check
/**
 * Typed event signal bus with per-listener error isolation.
 * @module engine/core/signal_bus
 */

/**
 * @template [P=unknown]
 * @typedef {(payload: P) => void} SignalHandler
 */

/**
 * @typedef {Object} SignalEmitResult
 * @property {number} delivered - Count of listeners invoked without throwing.
 * @property {unknown[]} errors - Errors caught from failing listeners.
 */

/**
 * @typedef {Object} SignalBusOptions
 * @property {(error: unknown, event: string, payload: unknown) => void} [onError]
 */

/**
 * @typedef {Object} SignalBus
 * @property {<P=unknown>(event: string, handler: SignalHandler<P>) => () => void} on
 * @property {<P=unknown>(event: string, handler: SignalHandler<P>) => () => void} once
 * @property {<P=unknown>(event: string, handler: SignalHandler<P>) => void} off
 * @property {<P=unknown>(event: string, payload?: P) => SignalEmitResult} emit
 * @property {(event?: string) => void} clear
 * @property {(event?: string) => number} listenerCount
 */

/**
 * Creates a lightweight signal bus. Listeners run in registration order and
 * exceptions in one listener never block subsequent listeners.
 * @param {SignalBusOptions} [options]
 * @returns {SignalBus}
 */
export function createSignalBus(options) {
  /** @type {Map<string, Set<SignalHandler<any>>>} */
  const listeners = new Map();
  const onError = options && typeof options.onError === "function" ? options.onError : null;

  /**
   * @template [P=unknown]
   * @param {string} event
   * @param {SignalHandler<P>} handler
   * @returns {() => void}
   */
  function on(event, handler) {
    if (typeof event !== "string" || !event || typeof handler !== "function") {
      return () => {};
    }
    let set = listeners.get(event);
    if (!set) {
      set = new Set();
      listeners.set(event, set);
    }
    set.add(handler);
    return () => off(event, handler);
  }

  /**
   * @template [P=unknown]
   * @param {string} event
   * @param {SignalHandler<P>} handler
   * @returns {() => void}
   */
  function once(event, handler) {
    if (typeof handler !== "function") return () => {};
    /** @type {SignalHandler<P>} */
    const wrapped = (payload) => {
      off(event, wrapped);
      handler(payload);
    };
    return on(event, wrapped);
  }

  /**
   * @template [P=unknown]
   * @param {string} event
   * @param {SignalHandler<P>} handler
   * @returns {void}
   */
  function off(event, handler) {
    const set = listeners.get(event);
    if (!set) return;
    set.delete(handler);
    if (set.size === 0) listeners.delete(event);
  }

  /**
   * @template [P=unknown]
   * @param {string} event
   * @param {P} [payload]
   * @returns {SignalEmitResult}
   */
  function emit(event, payload) {
    const set = listeners.get(event);
    if (!set || set.size === 0) return { delivered: 0, errors: [] };
    const snapshot = Array.from(set);
    let delivered = 0;
    /** @type {unknown[]} */
    const errors = [];
    for (const fn of snapshot) {
      try {
        fn(payload);
        delivered += 1;
      } catch (err) {
        errors.push(err);
        if (onError) {
          try {
            onError(err, event, payload);
          } catch (_) {
            // Keep error handler isolated as well.
          }
        }
      }
    }
    return { delivered, errors };
  }

  /**
   * @param {string} [event]
   * @returns {void}
   */
  function clear(event) {
    if (typeof event === "string") {
      listeners.delete(event);
    } else {
      listeners.clear();
    }
  }

  /**
   * @param {string} [event]
   * @returns {number}
   */
  function listenerCount(event) {
    if (typeof event === "string") {
      return listeners.get(event)?.size || 0;
    }
    let total = 0;
    for (const set of listeners.values()) total += set.size;
    return total;
  }

  return { on, once, off, emit, clear, listenerCount };
}

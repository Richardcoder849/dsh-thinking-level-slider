// Permanent thinking-level control — Client half.
// A retro sliding rheostat for the reasoning level, harmonized with the other
// composer buttons (DSH tokens, one brand accent): recessed metal groove,
// machined thumb with grip ridges and a dome highlight, hairline tick scale,
// end stops. On press it enlarges slightly, the thumb presses down, and
// synthesized mechanical clicks play: press click, detent ticks while sliding,
// settle click on release (off/low/medium/high/max). Loaded as a static client
// bundle via dsh.client; talks to the host over the connection RPC face
// (connection.api.sessions), so no custom host handlers.
window.__ModuleLoader__.load({
	id: "thinking-level-slider",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		let React = require("react");

		// ---- Sound: synthesized mechanical clicks (Web Audio, no files) ----
		var _audioCtx = null;
		function ensureAudio() {
			var AC = (typeof window !== "undefined") ? (window.AudioContext || window.webkitAudioContext) : null;
			if (!AC) return null;
			if (_audioCtx === null) {
				try { _audioCtx = new AC(); } catch (_) { return null; }
			}
			return _audioCtx;
		}
		function kick() {
			var ctx = ensureAudio();
			if (!ctx) return;
			if (ctx.state === "suspended") { try { ctx.resume(); } catch (_) {} }
		}
		function blip(freq, t0, dur, vol) {
			var ctx = ensureAudio();
			if (!ctx) return;
			try {
				var now = ctx.currentTime;
				var osc = ctx.createOscillator();
				var gain = ctx.createGain();
				osc.type = "triangle";
				osc.frequency.setValueAtTime(freq, now + t0);
				osc.frequency.exponentialRampToValueAtTime(Math.max(80, freq * 0.5), now + t0 + dur);
				gain.gain.setValueAtTime(0.0001, now + t0);
				gain.gain.exponentialRampToValueAtTime(vol, now + t0 + 0.005);
				gain.gain.exponentialRampToValueAtTime(0.0001, now + t0 + dur);
				osc.connect(gain).connect(ctx.destination);
				osc.start(now + t0);
				osc.stop(now + t0 + dur + 0.02);
			} catch (_) {}
		}
		function playPress() { blip(520, 0, 0.05, 0.2); }
		function playTick() { blip(1900, 0, 0.05, 0.28); blip(1000, 0.01, 0.055, 0.14); }
		function playSettle() { blip(650, 0, 0.1, 0.22); blip(1300, 0.003, 0.05, 0.1); }

		// ---- Retro sliding rheostat (viewBox 176x40) ----
		var BG1 = "var(--dsw-alias-bg-layer-1, #ffffff)";
		var BG2 = "var(--dsw-alias-bg-layer-2, #f4f4f5)";
		var BORDER1 = "var(--dsw-alias-border-l1, rgba(140,140,140,0.5))";
		var BORDER2 = "var(--dsw-alias-border-l2, rgba(120,120,120,0.7))";
		var ACCENT = "var(--dsw-alias-brand-primary, #4a9eff)";
		var TRACK_LEFT = 10;
		var TRACK_RIGHT = 166;
		var TRACK_W = TRACK_RIGHT - TRACK_LEFT;
		var TRACK_Y = 18;
		var TRACK_H = 8;
		var IDLE_W = 148;
		var IDLE_H = 34;
		var ENGAGED_SCALE = 1.08;

		function tickX(i, n) {
			return TRACK_LEFT + (i / (n - 1)) * TRACK_W;
		}

		function ThinkingSlider(props) {
			var sessionId = props.sessionId;
			var connection = props.connection;
			var sessions = connection.api.sessions;
			var useState = React.useState;
			var useEffect = React.useEffect;
			var useRef = React.useRef;
			var [state, setState] = useState(null);
			var [dragIndex, setDragIndex] = useState(null);
			var [focused, setFocused] = useState(false);
			var [engaged, setEngaged] = useState(false);
			var svgRef = useRef(null);
			var latestRef = useRef(null);
			var prevShownRef = useRef(null);
			var uid = React.useId().replace(/[^a-zA-Z0-9]/g, "");
			var grooveId = "groove" + uid;
			var thumbId = "thumb" + uid;

			// Load model state.
			useEffect(function () {
				var cancelled = false;
				setState(null);
				prevShownRef.current = null;
				Promise.resolve(sessions.models({ sessionId: sessionId })).then(function (res) {
					if (cancelled) return;
					if (res && res.result && res.result.ok) {
						var value = res.result.value;
						setState({ ok: true, current: value.current, groups: value.groups || [], routable: value.routable });
					} else {
						setState({ ok: false });
					}
				}).catch(function () {
					if (cancelled) return;
					setState({ ok: false });
				});
				return function () { cancelled = true; };
			}, [sessionId]);

			// Detent click on level change. Declared BEFORE any early return so hook
			// order stays identical across renders (React #310 guard).
			useEffect(function () {
				if (!state || !state.ok || !state.groups || !state.current) {
					prevShownRef.current = null;
					return;
				}
				var provider = state.current.provider;
				var model = state.current.model;
				var eff = [];
				for (var gi = 0; gi < state.groups.length; gi++) {
					if (state.groups[gi].id !== provider) continue;
					var ms = state.groups[gi].models || [];
					for (var mi = 0; mi < ms.length; mi++) {
						if (ms[mi].id !== model || !ms[mi].reasoning) continue;
						eff = (ms[mi].reasoning.efforts || []).slice();
					}
				}
				if (eff.length < 2) {
					prevShownRef.current = null;
					return;
				}
				var cur = state.current.reasoningEffort;
				var i = 0;
				for (var x = 0; x < eff.length; x++) {
					if (eff[x].id === cur) { i = x; break; }
				}
				var shown = dragIndex !== null ? dragIndex : i;
				if (prevShownRef.current !== null && prevShownRef.current !== shown) playTick();
				prevShownRef.current = shown;
			}, [state, dragIndex]);

			if (!state || !state.ok || !state.groups || !state.current) return null;

			var groups = state.groups;
			var provider = state.current.provider;
			var model = state.current.model;
			var efforts = [];
			for (var gi = 0; gi < groups.length; gi++) {
				if (groups[gi].id !== provider) continue;
				var ms = groups[gi].models || [];
				for (var mi = 0; mi < ms.length; mi++) {
					if (ms[mi].id !== model || !ms[mi].reasoning) continue;
					efforts = (ms[mi].reasoning.efforts || []).slice();
				}
			}
			if (efforts.length < 2) return null;

			var n = efforts.length;
			var currentId = state.current.reasoningEffort;
			var idx = 0;
			for (var i = 0; i < n; i++) {
				if (efforts[i].id === currentId) { idx = i; break; }
			}
			var shownIndex = dragIndex !== null ? dragIndex : idx;
			var label = efforts[shownIndex].name;
			var thumbX = tickX(shownIndex, n);
			var scale = engaged ? ENGAGED_SCALE : 1;
			var sizeW = IDLE_W * scale;
			var sizeH = IDLE_H * scale;

			function indexFromPointer(clientX, clientY) {
				var el = svgRef.current;
				if (!el) return 0;
				var rect = el.getBoundingClientRect();
				if (rect.width === 0 || rect.height === 0) return 0;
				var ux = ((clientX - rect.left) / rect.width) * 176;
				var frac = Math.max(0, Math.min(1, (ux - TRACK_LEFT) / TRACK_W));
				return Math.round(frac * (n - 1));
			}

			function commit(targetIndex) {
				if (targetIndex === idx) return;
				var nextId = efforts[targetIndex].id;
				var payload = { sessionId: sessionId, provider: provider, model: model };
				if (nextId != null && nextId !== "") payload.reasoningEffort = nextId;
				Promise.resolve(sessions.selectModel(payload)).then(function (res) {
					if (res && res.result && res.result.ok && res.result.value && res.result.value.selected) {
						playSettle();
						setState(function (prev) {
							if (!prev) return prev;
							return { ok: true, ...prev, current: res.result.value.selected };
						});
					}
				}).catch(function () {});
			}

			function onPointerDown(e) {
				kick();                    // ensure AudioContext is created/resumed inside the gesture
				playPress();               // immediate tactile feedback on any press
				var next = indexFromPointer(e.clientX, e.clientY);
				latestRef.current = next;
				setDragIndex(next);
				setEngaged(true);
				e.preventDefault();
				function onMove(ev) {
					var moved = indexFromPointer(ev.clientX, ev.clientY);
					latestRef.current = moved;
					setDragIndex(moved);
					ev.preventDefault();
				}
				function onUp() {
					window.removeEventListener("pointermove", onMove);
					window.removeEventListener("pointerup", onUp);
					window.removeEventListener("pointercancel", onUp);
					var finalIndex = latestRef.current === null ? idx : latestRef.current;
					latestRef.current = null;
					setDragIndex(null);
					setEngaged(false);
					commit(finalIndex);
				}
				window.addEventListener("pointermove", onMove);
				window.addEventListener("pointerup", onUp);
				window.addEventListener("pointercancel", onUp);
			}

			function onKeyDown(e) {
				kick();
				setFocused(true);
				if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
					e.preventDefault();
					commit(Math.max(0, idx - 1));
				} else if (e.key === "ArrowRight" || e.key === "ArrowUp") {
					e.preventDefault();
					commit(Math.min(n - 1, idx + 1));
				} else if (e.key === "Home") {
					e.preventDefault();
					commit(0);
				} else if (e.key === "End") {
					e.preventDefault();
					commit(n - 1);
				}
			}

			var ticks = [];
			for (var ti = 0; ti < n; ti++) {
				var tx = tickX(ti, n);
				var current = ti === shownIndex;
				ticks.push(React.createElement("line", {
					key: "tick-" + ti,
					x1: tx, y1: current ? 27.5 : 29,
					x2: tx, y2: current ? 33.5 : 32.5,
					stroke: current ? ACCENT : BORDER2,
					strokeWidth: current ? 2 : 1,
					strokeLinecap: "round",
					style: { transition: "stroke 0.12s ease" }
				}));
			}

			return React.createElement("div",
				{
					style: {
						display: "inline-flex",
						alignItems: "center",
						gap: "8px",
						height: "38px",
						padding: "0 4px",
						userSelect: "none",
						fontFamily: "inherit"
					}
				},
				React.createElement("svg",
					{
						ref: svgRef,
						role: "slider",
						tabIndex: 0,
						viewBox: "0 0 176 40",
						width: sizeW,
						height: sizeH,
						title: "思考等级",
						"aria-label": "思考等级",
						"aria-valuemin": 0,
						"aria-valuemax": n - 1,
						"aria-valuenow": shownIndex,
						"aria-valuetext": label,
						onPointerDown: onPointerDown,
						onKeyDown: onKeyDown,
						onFocus: function (e) {
							try {
								if (e.target && typeof e.target.matches === "function" && e.target.matches(":focus-visible")) setFocused(true);
							} catch (_) {}
						},
						onBlur: function () { setFocused(false); },
						style: {
							display: "block",
							touchAction: "none",
							cursor: engaged ? "grabbing" : "grab",
							outline: focused ? "1px solid " + ACCENT : "none",
							outlineOffset: "2px",
							transformOrigin: "50% 50%",
							transform: "scale(" + scale + ")",
							transition: "transform 0.12s ease"
						}
					},
					React.createElement("defs", null,
						React.createElement("linearGradient", { id: grooveId, x1: "0", y1: "0", x2: "0", y2: "1" },
							React.createElement("stop", { offset: "0%", stopColor: "#000000", stopOpacity: 0.12 }),
							React.createElement("stop", { offset: "100%", stopColor: "#ffffff", stopOpacity: 0.06 })
						),
						React.createElement("radialGradient", { id: thumbId, cx: "50%", cy: "26%", r: "85%" },
							React.createElement("stop", { offset: "0%", stopColor: "#ffffff", stopOpacity: 0.32 }),
							React.createElement("stop", { offset: "55%", stopColor: "#ffffff", stopOpacity: 0 }),
							React.createElement("stop", { offset: "100%", stopColor: "#000000", stopOpacity: 0.2 })
						)
					),
					React.createElement("line", { x1: 7, y1: 13, x2: 7, y2: 31, stroke: BORDER1, strokeWidth: 1, opacity: 0.7 }),
					React.createElement("line", { x1: 169, y1: 13, x2: 169, y2: 31, stroke: BORDER1, strokeWidth: 1, opacity: 0.7 }),
					React.createElement("rect", { x: TRACK_LEFT, y: TRACK_Y, width: TRACK_W, height: TRACK_H, rx: 4, fill: BG2, stroke: BORDER2, strokeWidth: 1 }),
					React.createElement("rect", { x: TRACK_LEFT, y: TRACK_Y, width: TRACK_W, height: TRACK_H, rx: 4, fill: "url(#" + grooveId + ")" }),
					React.createElement("line", { x1: TRACK_LEFT, y1: 31.5, x2: TRACK_RIGHT, y2: 31.5, stroke: BORDER1, strokeWidth: 1, opacity: 0.5 }),
					ticks,
					React.createElement("g", {
						key: "thumb",
						style: {
							transform: "translateX(" + thumbX + "px)",
							transformBox: "view-box",
							transition: "transform 0.16s cubic-bezier(0.25, 0.6, 0.3, 1)"
						}
					},
						React.createElement("rect", { x: -9, y: 7, width: 18, height: 26, rx: 3, fill: BG1, stroke: BORDER2, strokeWidth: 1 }),
						React.createElement("rect", { x: -9, y: 7, width: 18, height: 26, rx: 3, fill: "url(#" + thumbId + ")" }),
						React.createElement("rect", { x: -8, y: 7.5, width: 16, height: 1.5, rx: 0.75, fill: "rgba(255,255,255,0.4)" }),
						React.createElement("line", { x1: -3.5, y1: 15, x2: -3.5, y2: 24, stroke: BORDER1, strokeWidth: 0.75, opacity: 0.55 }),
						React.createElement("line", { x1: 3.5, y1: 15, x2: 3.5, y2: 24, stroke: BORDER1, strokeWidth: 0.75, opacity: 0.55 }),
						engaged ? React.createElement("rect", { x: -9, y: 7, width: 18, height: 26, rx: 3, fill: "rgba(0,0,0,0.08)" }) : null,
						React.createElement("rect", { x: -1.2, y: 28.5, width: 2.4, height: 4, rx: 1, fill: ACCENT })
					)
				),
				React.createElement("span",
					{
						style: {
							color: "var(--dsw-alias-label-primary, inherit)",
							fontSize: "12px",
							lineHeight: "16px",
							fontWeight: 500,
							minWidth: "44px",
							textAlign: "left"
						}
					},
					label
				)
			);
		}

		var inject = ["connection", "slots"];
		function apply(ctx) {
			ctx.inject(["slots"], function (scope) {
				var slots = scope.slots;
				slots.inject("conversation.input.left", function () {
					return slots.register(
						{ name: "conversation.input.left", id: "thinking-level", order: 20, label: "思考等级" },
						function (props) {
							var conn = ctx.get("connection");
							if (conn === void 0 || conn.api === void 0) return null;
							return React.createElement(ThinkingSlider, { sessionId: props.sessionId, connection: conn });
						}
					);
				});
			});
		}

		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	}
});

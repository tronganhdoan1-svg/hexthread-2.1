// timed steps that Restart can cancel

// timed steps of an attack (hits, effects, sounds) go through later(), so Restart can cancel them:
// a timer firing after the Frame is disposed would draw on a stage that no longer exists
const timers = new Set();

export function later(time, fn) {
	const timer = timeout(time, () => {
		timers.delete(timer);
		fn();
	});
	timers.add(timer);
}

// run fn again and again, with "time" seconds in between
export function every(time, fn) {
	timers.add(interval(time, fn));
}

export function clearTimers() {
	for (const timer of timers) {
		timer.clear();
	}
	timers.clear();
}

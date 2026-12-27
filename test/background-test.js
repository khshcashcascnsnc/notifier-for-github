import test from 'ava';
import sinon from 'sinon';
import {fakeFetch} from './util.js';

test.serial('online/offline listeners recover from offline badge when connection returns', async t => {
	const listeners = new Map();
	const originalAddEventListener = globalThis.addEventListener;
	const originalFetch = globalThis.fetch;
	const originalAction = browser.action;
	const originalOffscreen = browser.offscreen;
	const originalNavigatorDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

	let isOnline = false;
	Object.defineProperty(globalThis, 'navigator', {
		configurable: true,
		value: {
			userAgent: 'Mozilla/5.0 Chrome/120.0.0.0',
			get onLine() {
				return isOnline;
			}
		}
	});

	globalThis.addEventListener = (event, handler) => {
		listeners.set(event, handler);
	};

	browser.flush();
	browser.storage.sync.get.callsFake((key, cb) => {
		cb({
			options: {
				token: 'a1b2c3d4e5f6g7h8i9j0a1b2c3d4e5f6g7h8i9j0',
				rootUrl: 'https://api.github.com',
				onlyParticipating: false
			}
		});
	});
	browser.storage.local.get.resolves({});
	browser.storage.local.set.resolves();
	browser.action = {
		onClicked: {addListener: sinon.stub()},
		setBadgeText: sinon.stub(),
		setBadgeBackgroundColor: sinon.stub(),
		setTitle: sinon.stub()
	};
	browser.offscreen = {
		hasDocument: sinon.stub().resolves(true),
		createDocument: sinon.stub().resolves()
	};

	globalThis.fetch = fakeFetch({body: []});

	try {
		await import('../source/background.js');
		await new Promise(resolve => {
			setTimeout(resolve, 50);
		});

		t.true(listeners.has('online'));
		t.true(listeners.has('offline'));
		t.true(browser.action.setBadgeText.calledWith({text: 'off'}));

		// Simulate regaining internet connection
		browser.action.setBadgeText.resetHistory();
		isOnline = true;
		await listeners.get('online')();

		t.true(browser.action.setBadgeText.calledWith({text: ''}));
	} finally {
		globalThis.addEventListener = originalAddEventListener;
		globalThis.fetch = originalFetch;
		browser.action = originalAction;
		browser.offscreen = originalOffscreen;
		if (originalNavigatorDescriptor) {
			Object.defineProperty(globalThis, 'navigator', originalNavigatorDescriptor);
		}
	}
});

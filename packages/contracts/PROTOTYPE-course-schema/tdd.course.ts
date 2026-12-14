// PROTOTYPE — a Course hand-generated from the real `tdd` Skill (fixtures/tdd), standing in for
// what `claude -p --json-schema` would return. build.ts writes it out as tdd.course.generated.json.
// Line numbers cite fixtures/tdd as numbered in the prompt.

import type { GeneratedCourse } from "./course";

const ts = "typescript";

export const tddCourse: GeneratedCourse = {
	title: "Test-Driven Development",
	summary:
		"How to make the red–green loop produce tests worth keeping. You'll learn what a good test is, where tests belong, when to mock, and the rules that keep each cycle small.",
	skillType: "best-practices",
	rules: [
		{
			id: "test-behavior-not-implementation",
			statement:
				"Test behavior through public interfaces, not implementation details.",
			rationale:
				"Code can change entirely without its behavior changing. A test that only sees the public interface survives refactors.",
			sources: [{ file: "SKILL.md", fromLine: 14, toLine: 14 }],
		},
		{
			id: "name-tests-as-specifications",
			statement:
				"Name each test for the capability it proves, so it reads like a specification.",
			rationale:
				'"User can checkout with valid cart" says exactly what exists. A name that describes how the code works is a red flag.',
			sources: [
				{ file: "SKILL.md", fromLine: 14, toLine: 14 },
				{ file: "tests.md", fromLine: 22, toLine: 22 },
				{ file: "tests.md", fromLine: 44, toLine: 44 },
			],
		},
		{
			id: "one-logical-assertion",
			statement: "Make one logical assertion per test.",
			rationale:
				"A test that checks one thing fails for one reason, so its name stays true.",
			sources: [{ file: "tests.md", fromLine: 23, toLine: 23 }],
		},
		{
			id: "verify-through-the-interface",
			statement:
				"Verify results through the interface, never through a side channel such as querying the database.",
			rationale:
				"A side-channel check couples the test to storage details, so it breaks on refactors when behavior hasn't changed.",
			sources: [
				{ file: "SKILL.md", fromLine: 30, toLine: 30 },
				{ file: "tests.md", fromLine: 45, toLine: 60 },
			],
		},
		{
			id: "independent-expected-values",
			statement:
				"Take expected values from an independent source of truth, never by recomputing them the way the code does.",
			rationale:
				"An assertion that restates the implementation passes by construction and can never disagree with the code.",
			sources: [
				{ file: "SKILL.md", fromLine: 31, toLine: 31 },
				{ file: "tests.md", fromLine: 63, toLine: 76 },
			],
		},
		{
			id: "confirm-seams-first",
			statement:
				"Write down the seams under test and confirm them with the user before writing any test.",
			rationale:
				"You can't test everything. Agreeing seams up front puts effort on critical paths and complex logic instead of every edge case.",
			sources: [{ file: "SKILL.md", fromLine: 22, toLine: 24 }],
		},
		{
			id: "use-domain-language",
			statement:
				"Use the project's domain language in test names and interfaces.",
			rationale:
				"Reading the glossary and ADRs first keeps tests speaking the same vocabulary as the rest of the codebase.",
			sources: [{ file: "SKILL.md", fromLine: 10, toLine: 10 }],
		},
		{
			id: "mock-only-at-boundaries",
			statement:
				"Mock only at system boundaries, never your own modules or internal collaborators.",
			rationale:
				"External APIs, time and randomness are outside your control. Anything you control should run for real in the test.",
			sources: [{ file: "mocking.md", fromLine: 3, toLine: 14 }],
		},
		{
			id: "inject-external-dependencies",
			statement:
				"Pass external dependencies in rather than creating them inside the function.",
			rationale:
				"An injected client can be swapped for a mock. One constructed inside the function can't.",
			sources: [{ file: "mocking.md", fromLine: 20, toLine: 35 }],
		},
		{
			id: "prefer-sdk-style-interfaces",
			statement:
				"Give each external operation its own function instead of one generic fetcher.",
			rationale:
				"Each mock then returns one specific shape, with no conditional logic in test setup and type safety per endpoint.",
			sources: [{ file: "mocking.md", fromLine: 37, toLine: 59 }],
		},
		{
			id: "work-in-vertical-slices",
			statement:
				"Work in vertical slices: one test, one implementation, repeat.",
			rationale:
				"Writing all tests first verifies imagined behavior and commits to a test structure before you understand the implementation.",
			sources: [
				{ file: "SKILL.md", fromLine: 32, toLine: 32 },
				{ file: "SKILL.md", fromLine: 37, toLine: 37 },
			],
		},
		{
			id: "red-before-green",
			statement:
				"Write the failing test first, then only enough code to pass it.",
			rationale:
				"Don't anticipate future tests or add speculative features: each cycle does only what its one test asks.",
			sources: [{ file: "SKILL.md", fromLine: 36, toLine: 36 }],
		},
		{
			id: "refactor-outside-the-loop",
			statement:
				"Keep refactoring out of the red–green cycle; it belongs to review.",
			rationale:
				"The loop is for implementing one slice. Refactoring is a separate stage with its own skill.",
			sources: [{ file: "SKILL.md", fromLine: 38, toLine: 38 }],
		},
	],
	modules: [
		{
			id: "good-tests",
			title: "What a good test is",
			summary:
				"Tests that read like specifications and survive refactors, and the three ways tests go wrong.",
			lessons: [
				{
					id: "test-behavior",
					title: "Test behavior, not implementation",
					summary:
						"A good test describes what the code does for its callers, through the public interface only.",
					blocks: [
						{
							kind: "prose",
							markdown:
								"TDD is the red → green loop, but the loop only pays off if the tests it produces are worth keeping. The first question is what a good test even is.",
							sources: [{ file: "SKILL.md", fromLine: 8, toLine: 8 }],
						},
						{ kind: "rule", ruleId: "test-behavior-not-implementation" },
						{
							kind: "prose",
							markdown:
								"Test **integration-style**: through real interfaces, not mocks of internal parts. This test only touches the cart and checkout a caller would use:",
							sources: [{ file: "tests.md", fromLine: 5, toLine: 5 }],
						},
						{
							kind: "code",
							language: ts,
							code: `test("user can checkout with valid cart", async () => {
  const cart = createCart();
  cart.add(product);
  const result = await checkout(cart, paymentMethod);
  expect(result.status).toBe("confirmed");
});`,
							verdict: "good",
							caption: "Tests observable behavior",
							sources: [{ file: "tests.md", fromLine: 7, toLine: 15 }],
						},
						{ kind: "rule", ruleId: "name-tests-as-specifications" },
						{
							kind: "prose",
							markdown:
								"A good test:\n\n- tests behavior callers care about\n- uses the public API only\n- survives internal refactors\n- describes **what**, not **how**",
							sources: [{ file: "tests.md", fromLine: 17, toLine: 22 }],
						},
						{ kind: "rule", ruleId: "one-logical-assertion" },
					],
					listeningScript: {
						sections: [
							"Test-driven development is a simple loop: write a failing test, then make it pass. Red, then green. But the loop is only worth running if the tests it leaves behind are worth keeping. So let's start with the question underneath everything else: what makes a test good?\n\nHere's the core idea. A good test checks behavior through the public interface, not implementation details. The code behind that interface could be rewritten from scratch, and the test shouldn't notice. If it does notice, it was testing the wrong thing.\n\nPicture a test called \"user can checkout with valid cart\". It creates a cart, adds a product, checks out with a payment method, and expects the result to come back confirmed. That's it. It never asks how checkout works inside. It only uses what a real caller would use.\n\nNotice the name, too. \"User can checkout with valid cart\" reads like a line from a specification. It tells you exactly what capability exists. A good test name describes what the system does, never how it does it.\n\nSo, four things to listen for in a good test. It tests behavior that callers care about. It uses the public API only. It survives internal refactors. And it describes what, not how. One last habit: keep to one logical assertion per test, so when it fails, it fails for one reason.",
						],
					},
				},
				{
					id: "bad-tests",
					title: "Three ways a test goes wrong",
					summary:
						"Implementation-coupled tests, side-channel checks and tautological assertions, and how to spot each.",
					blocks: [
						{
							kind: "prose",
							markdown:
								"**Implementation-coupled** tests mock internal collaborators, test private methods, or assert on call counts and order. The tell: the test breaks when you refactor, but behavior hasn't changed.",
							sources: [
								{ file: "SKILL.md", fromLine: 30, toLine: 30 },
								{ file: "tests.md", fromLine: 38, toLine: 43 },
							],
						},
						{
							kind: "code",
							language: ts,
							code: `test("checkout calls paymentService.process", async () => {
  const mockPayment = jest.mock(paymentService);
  await checkout(cart, payment);
  expect(mockPayment.process).toHaveBeenCalledWith(cart.total);
});`,
							verdict: "bad",
							caption: "Tests implementation details",
							sources: [{ file: "tests.md", fromLine: 29, toLine: 36 }],
						},
						{
							kind: "prose",
							markdown:
								"A quieter version of the same mistake is checking the result **through a side channel** instead of the interface:",
							sources: [{ file: "tests.md", fromLine: 45, toLine: 45 }],
						},
						{
							kind: "code",
							language: ts,
							code: `test("createUser saves to database", async () => {
  await createUser({ name: "Alice" });
  const row = await db.query("SELECT * FROM users WHERE name = ?", ["Alice"]);
  expect(row).toBeDefined();
});`,
							verdict: "bad",
							caption: "Bypasses the interface to verify",
							sources: [{ file: "tests.md", fromLine: 48, toLine: 53 }],
						},
						{
							kind: "code",
							language: ts,
							code: `test("createUser makes user retrievable", async () => {
  const user = await createUser({ name: "Alice" });
  const retrieved = await getUser(user.id);
  expect(retrieved.name).toBe("Alice");
});`,
							verdict: "good",
							caption: "Verifies through the interface",
							sources: [{ file: "tests.md", fromLine: 55, toLine: 60 }],
						},
						{ kind: "rule", ruleId: "verify-through-the-interface" },
						{
							kind: "prose",
							markdown:
								"**Tautological** tests recompute the expected value the way the code does, so they pass by construction and can never disagree with the code.",
							sources: [{ file: "SKILL.md", fromLine: 31, toLine: 31 }],
						},
						{
							kind: "code",
							language: ts,
							code: `test("calculateTotal sums line items", () => {
  const items = [{ price: 10 }, { price: 5 }];
  const expected = items.reduce((sum, i) => sum + i.price, 0);
  expect(calculateTotal(items)).toBe(expected);
});`,
							verdict: "bad",
							caption:
								"Expected value is recomputed the way the code computes it",
							sources: [{ file: "tests.md", fromLine: 66, toLine: 71 }],
						},
						{
							kind: "code",
							language: ts,
							code: `test("calculateTotal sums line items", () => {
  expect(calculateTotal([{ price: 10 }, { price: 5 }])).toBe(15);
});`,
							verdict: "good",
							caption: "Expected value is an independent, known literal",
							sources: [{ file: "tests.md", fromLine: 73, toLine: 76 }],
						},
						{ kind: "rule", ruleId: "independent-expected-values" },
					],
					listeningScript: {
						sections: [
							"There are three common ways a test goes wrong. Once you can hear them, you'll start noticing them everywhere.\n\nThe first is the implementation-coupled test. It mocks the code's own internal collaborators, tests private methods, or checks how many times something was called and in what order. Imagine a test named \"checkout calls payment service dot process\". It replaces the payment service with a mock, runs checkout, and then asserts that the mock was called with the cart total. The name gives it away: it describes how checkout works, not what it achieves. The tell for this whole family is simple. The test breaks when you refactor, even though the behavior hasn't changed.\n\nThe second is quieter: verifying through a side channel. Say a test creates a user called Alice, then reaches straight into the database with a SQL query to check that a row exists. It works today, but it's now tied to how users are stored. The better version creates Alice, then fetches her back through the normal get-user call and checks her name. Same confidence, but only through the interface.",
							"The third is the tautological test, and it's the sneakiest, because it always passes. It works out the expected value the same way the code does. For example, a test for calculate total that builds a list of prices, adds them up with its own reduce, and then expects calculate total to match. If the code's logic is wrong, the test's logic is wrong in exactly the same way, so it can never disagree.\n\nThe fix is to take expected values from somewhere independent: a known-good literal, a worked example, or the spec. Prices of ten and five should total fifteen. Write fifteen. That number came from you, not from the code, which is exactly why it can catch a mistake.",
						],
					},
				},
			],
		},
		{
			id: "seams-and-mocks",
			title: "Seams and mocks",
			summary:
				"Deciding where tests go, and keeping mocks at the edges of the system.",
			lessons: [
				{
					id: "agree-seams",
					title: "Agree the seams before the first test",
					summary:
						"Tests live at seams, the public boundaries you observe behavior through, and the seams are agreed up front.",
					blocks: [
						{
							kind: "prose",
							markdown:
								"A **seam** is the public boundary you test at: the interface where you can observe behavior without reaching inside. Tests live at seams, never against internals.",
							sources: [{ file: "SKILL.md", fromLine: 20, toLine: 20 }],
						},
						{ kind: "rule", ruleId: "confirm-seams-first" },
						{
							kind: "prose",
							markdown:
								'Ask: *"What\'s the public interface, and which seams should we test?"* Give each proposed seam a one-line note on what it catches and what it misses. If the interface itself is in question (how deep the module is, where the seam belongs), reach for the `codebase-design` skill for the vocabulary.',
							sources: [
								{ file: "SKILL.md", fromLine: 24, toLine: 24 },
								{ file: "SKILL.md", fromLine: 26, toLine: 26 },
							],
						},
						{ kind: "rule", ruleId: "use-domain-language" },
					],
					listeningScript: {
						sections: [
							"Before you write a single test, there's a decision to make: where do the tests go?\n\nThe answer is: at seams. A seam is a public boundary, the interface where you can watch behavior from the outside without reaching inside. Tests live at seams and never against internals.\n\nThe important habit is to agree the seams up front. Before writing any test, write down the seams you plan to test and confirm them with whoever you're working with. No test gets written at a seam nobody agreed to. You can't test everything, and agreeing seams first is how the effort lands on the critical paths and the complex logic, instead of being spread thin across every edge case.\n\nA useful question to open with is: what's the public interface, and which seams should we test? For each seam you propose, add one line on what it would catch and what it would miss.\n\nAnd while you're exploring, read the project's glossary if it has one. Test names should use the same domain language as the rest of the codebase.",
						],
					},
				},
				{
					id: "mock-boundaries",
					title: "Mock only at system boundaries",
					summary:
						"What to mock, what never to mock, and how to design boundaries that are easy to mock.",
					blocks: [
						{
							kind: "prose",
							markdown:
								"Mock at **system boundaries** only: external APIs like payments or email, time and randomness, and sometimes the database or file system (prefer a test database). Don't mock your own classes, internal collaborators, or anything else you control.",
							sources: [{ file: "mocking.md", fromLine: 3, toLine: 14 }],
						},
						{ kind: "rule", ruleId: "mock-only-at-boundaries" },
						{
							kind: "code",
							language: ts,
							code: `// Easy to mock
function processPayment(order, paymentClient) {
  return paymentClient.charge(order.total);
}

// Hard to mock
function processPayment(order) {
  const client = new StripeClient(process.env.STRIPE_KEY);
  return client.charge(order.total);
}`,
							verdict: "neutral",
							caption: "Dependency injection makes the boundary swappable",
							sources: [{ file: "mocking.md", fromLine: 24, toLine: 35 }],
						},
						{ kind: "rule", ruleId: "inject-external-dependencies" },
						{
							kind: "code",
							language: ts,
							code: `// GOOD: Each function is independently mockable
const api = {
  getUser: (id) => fetch(\`/users/\${id}\`),
  getOrders: (userId) => fetch(\`/users/\${userId}/orders\`),
  createOrder: (data) => fetch('/orders', { method: 'POST', body: data }),
};

// BAD: Mocking requires conditional logic inside the mock
const api = {
  fetch: (endpoint, options) => fetch(endpoint, options),
};`,
							verdict: "neutral",
							caption: "SDK-style interface versus a generic fetcher",
							sources: [{ file: "mocking.md", fromLine: 41, toLine: 53 }],
						},
						{ kind: "rule", ruleId: "prefer-sdk-style-interfaces" },
					],
					listeningScript: {
						sections: [
							"Mocks are useful, but only in one place: at the boundaries of your system.\n\nMock the things you don't control. External APIs, like a payment provider or an email service. Time and randomness. Sometimes the database or the file system, though a real test database is usually better. What you shouldn't mock is your own code: your own classes and modules, and the collaborators inside your system. If you control it, let it run for real.\n\nTo make those boundaries easy to mock, design for it. The first technique is dependency injection. Compare two versions of a process payment function. The easy one takes the order and a payment client as arguments, and simply asks the client to charge the total. The hard one builds its own Stripe client inside the function, reading a key from the environment. The first one lets a test hand in a fake client. The second one leaves no way in.\n\nThe second technique is to prefer an SDK-style interface over a generic fetcher. Instead of one fetch function that takes any endpoint, give each operation its own function: get user, get orders, create order. Now each mock returns one specific shape, there's no branching logic in your test setup, it's obvious which endpoints a test touches, and you get type safety for each one.",
						],
					},
				},
			],
		},
		{
			id: "the-loop",
			title: "The red–green loop",
			summary: "The rules that keep each cycle small and honest.",
			lessons: [
				{
					id: "vertical-slices",
					title: "Work in vertical slices",
					summary:
						"One test, one implementation, repeat, each test a tracer bullet informed by the last.",
					blocks: [
						{
							kind: "prose",
							markdown:
								"**Horizontal slicing** means writing all the tests first, then all the implementation. Bulk tests verify *imagined* behavior: they test the shape of things rather than what users see, and they commit to a test structure before you understand the implementation.",
							sources: [{ file: "SKILL.md", fromLine: 32, toLine: 32 }],
						},
						{ kind: "rule", ruleId: "work-in-vertical-slices" },
						{
							kind: "prose",
							markdown:
								"Treat each test as a **tracer bullet**: it responds to what the last cycle taught you. One seam, one test, one minimal implementation per cycle.",
							sources: [
								{ file: "SKILL.md", fromLine: 32, toLine: 32 },
								{ file: "SKILL.md", fromLine: 37, toLine: 37 },
							],
						},
					],
					listeningScript: {
						sections: [
							"It's tempting to write all your tests first and then all the code. It feels thorough. It's actually a trap, and it has a name: horizontal slicing.\n\nWhen you write tests in bulk, you're testing behavior you've only imagined. You end up testing the shape of things rather than what a user would actually see, the tests stop reacting to real changes, and you've locked in a test structure before you understand the implementation.\n\nWork in vertical slices instead. One test, then just enough implementation to pass it, then the next test. Think of each test as a tracer bullet: you fire one, see where it lands, and aim the next one using what you just learned. One seam, one test, one minimal implementation, every cycle.",
						],
					},
				},
				{
					id: "red-before-green",
					title: "Red before green, then stop",
					summary:
						"Write the failing test first, pass it with the least code, and leave refactoring to review.",
					blocks: [
						{ kind: "rule", ruleId: "red-before-green" },
						{
							kind: "prose",
							markdown:
								"Don't anticipate future tests or add speculative features. The next test will ask for what it needs.",
							sources: [{ file: "SKILL.md", fromLine: 36, toLine: 36 }],
						},
						{ kind: "rule", ruleId: "refactor-outside-the-loop" },
					],
					listeningScript: {
						sections: [
							"Two rules keep the loop honest.\n\nFirst: red before green. Always write the failing test first, and then write only enough code to make it pass. Don't anticipate the next test, and don't add features you think you'll need. The next test will ask for what it needs.\n\nSecond: refactoring isn't part of the loop. The red to green cycle is for implementing one slice. Cleaning up the design belongs to the review stage that comes after, not in the middle of a cycle. Keep the loop small, and let review do its own job.",
						],
					},
				},
			],
		},
	],
};

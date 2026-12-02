---
name: john-code-patterns
description: Write, modify, and review code with justified abstractions, explicit control flow, precise names, useful comments, and meaningful tests. Use for implementation, refactoring, and code reviews focused on readability and simplicity.
---

# John Code Patterns

Favor code that can be read, modified, and verified by following a few explicit
steps. Reduce the mental effort required to understand it, not merely its line
count.

Respect the project's conventions and the language's idioms. Apply these
criteria to the requested work without extending refactoring to unrelated code.

## Reasoning Before Implementation

Before adding structure, identify:
- The concrete behavior to achieve.
- The part of the code that owns that responsibility.
- Existing structures and capabilities that can already solve it.
- The actual constraints to preserve.
- The most direct way to verify the result.

Implement what is needed today. Do not add options, interfaces, strategies, or
configuration layers for purely hypothetical variations.

Prefer capabilities of the language, standard library, and existing dependencies
when they solve the problem well.

## Abstractions and Reuse

Keep single-use logic inline when it remains readable. Do not extract a function
merely because a block is long.

Extraction is useful when it:
- Centralizes a genuinely shared rule.
- Isolates a responsibility with understandable inputs and results.
- Hides details that distract from the main flow.
- Makes a resource, side-effect, or integration boundary explicit.

Consider the cost as well: jumps between files, extra parameters, implicit state,
and generic names can make a helper harder to understand than inline code.

Two similar blocks do not necessarily represent the same rule. Share them when
they have the same meaning and should evolve together. Avoid helpers full of
flags that combine different behaviors.

Do not introduce wrappers that merely forward calls without adding a useful
contract, policy, or boundary.

## Functions and Control Flow

Organize code in the order in which the problem is solved. Make transformations,
state transitions, and side effects visible.

Use guard clauses when they eliminate unnecessary nesting and keep the main
path clear.

Prefer explicit conditions over nested ternaries, compact expressions with side
effects, and combinations that are difficult to follow.

Do not impose arbitrary line limits. A long but cohesive function can be clearer
than many functions that force the reader to reconstruct the flow. Split it when
it mixes responsibilities or requires too much simultaneous context.

Before extracting code for readability, try improving names, operation order,
conditions, and visual separation.

## Spacing and Visual Organization

Separate groups that represent distinct steps with a blank line: validation,
preparation, processing, side effects, and returning the result.

Keep statements that form a single operation together. Do not insert a blank
line after every statement.

Spread long conditions, dense calls, and error handling across multiple lines
when doing so helps distinguish their parts.

Use section comments only when names and spacing are insufficient. Do not turn
every function into a sequence of headings.

Follow the project's formatter; avoid unnecessary formatting changes outside the
affected code.

## Naming

Choose names that describe meaning in the domain and context. Avoid names such
as `data`, `manager`, `helper`, or `process` when they hide information needed to
understand the code.

Use verbs for operations and nouns for values and entities. Make booleans read
as conditions, following local idioms.

Distinguish units, coordinate systems, or representations in names when confusing
them could cause errors: durations in milliseconds, bytes, encoded text, or
resolved values versus requested values.

Use the same term for the same concept. Do not use different synonyms to make
equivalent objects appear distinct.

Precision depends on scope: a local index can be named `i`; a value that crosses
multiple phases needs a more explicit name. Avoid both opaque abbreviations and
names that repeat the entire context.

## Comments and Documentation

Comment on the reason for a choice, a non-obvious constraint, or a consequence
that the reader might not recognize from the code.

Useful comments explain:
- Resource ownership, lifetime, and release.
- Required operation ordering.
- Invariants and boundaries between phases.
- Tradeoffs and compatibility constraints.
- Workarounds, including the cause that makes them necessary.

Place comments close to the code they describe. Do not narrate operations that
are already evident from names or syntax.

If a comment is needed to explain what a confusing expression does, first try
rewriting the expression.

Document relevant public contracts: defaults, precedence, mutations, ownership,
errors, and fallback behavior. Avoid repetitive documentation on self-explanatory
functions.

Update or remove comments when the code changes.

## Responsibilities, Data, and Errors

Modify the module that owns the behavior. Do not move domain logic into
orchestration or adapters merely because they are convenient places to reach.

Centralize shared rules while keeping context-specific decisions in the
component that has the necessary information.

Make resource creation, borrowing, copying, transfer, and release recognizable.
Handle error paths as well.

Validate external inputs and trust boundaries. Internally, use established
contracts without repeating checks that have no concrete justification.
Independent boundaries may require independent validation.

Do not turn errors into apparent successes with empty catches, arbitrary default
values, or silent fallbacks. Add useful context and preserve the cause when
possible.

## Tests That Protect Behavior

Add a test when it protects a contract, a plausible regression, a meaningful edge
case, or an interaction that can break.

Before writing it, identify:
"What real error would make this test fail?"

If there is no concrete answer, reconsider the test's value.

Avoid tests that:
- Verify only constants, assignments, or language primitives.
- Copy the algorithm to calculate the expected result.
- Check internal calls without a contract that requires them.
- Lock down private names or code structure without protecting behavior.
- Duplicate a check without adding a distinct risk or scenario.

Prefer representative inputs and observable results. Use expected results that
are independent of the implementation.

A small test is not automatically trivial: zero, empty strings, rounding, or
single conditions can be critical cases. Judge the risk protected, not the
complexity of the test.

Test internal functions when they contain meaningful logic. Do not export private
details or introduce abstractions solely to make an obvious step testable.

Use mocks at boundaries that require them; avoid simulating the entire
implementation until the test verifies only its own mocks.

Follow repository conventions for test placement. Do not prohibit inline tests
in languages that support them: remove noise, not a legitimate location.

Run relevant checks and the checks required by the project. Do not delete
existing tests merely because they look simple: first determine which contract
or regression they protect.

## Final Review

Before considering the change complete, check:
- Does each new abstraction have a concrete justification?
- Can the flow be understood without chasing unnecessary helpers?
- Do names, spacing, and comments help at the genuinely difficult points?
- Can the tests detect meaningful errors?
- Does the change stay within the requested responsibility and scope?

In reviews, report concrete problems with their location, consequence, and
proposed simplification. Distinguish defects from stylistic preferences. Do not
propose rewrites merely to make code match your taste.

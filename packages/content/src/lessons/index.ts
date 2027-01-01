/**
 * What is taught and asked in the Simulator. Only the server reads this folder: a phone gets a question without its answer.
 * Written for this game, not taken from a course or an exam of a school. To add a lesson: three short ideas, two questions for the class, and at least three for the exam.
 * The FIRST answer is the right one. The server mixes them. tests/unit/study.test.ts checks the form, a student of the school should check the content.
 */
export interface Question { ask: string; answers: [right: string, string, string, string]; why: string }
export interface Lesson { title: string; ideas: [string, string, string]; questions: [Question, Question]; exam: Question[] }

/** Semester, then module, then one lesson for each class. */
export const LESSONS: Record<string, Record<string, Lesson[]>> = {
  'ensia-y1-s1': {
    maths: [
      {
        title: 'Statements and implication',
        ideas: [
          'A statement is either true or false, never both. "7 is an even number" is a statement, and it is false.',
          '"If P then Q" is false in one case only: P is true and Q is false.',
          '"If not Q then not P" is the contrapositive. It always says the same as "if P then Q". The converse, "if Q then P", does not.',
        ],
        questions: [
          { ask: 'P is true and Q is false. What is "if P then Q"?', answers: ['False', 'True', 'Both true and false', 'Not a statement'], why: 'This is the only case where an implication is false.' },
          { ask: '"If it rains, the ground is wet." Which one says the same?', answers: ['If the ground is not wet, it does not rain', 'If the ground is wet, it rains', 'If it does not rain, the ground is not wet', 'It always rains'], why: 'The contrapositive turns the order around and denies both parts.' },
        ],
        exam: [
          { ask: 'What is the negation of "every student passed"?', answers: ['At least one student did not pass', 'No student passed', 'Every student failed', 'At least one student passed'], why: 'One exception is enough to make "every" false.' },
          { ask: 'P is false and Q is false. What is "if P then Q"?', answers: ['True', 'False', 'Both true and false', 'It cannot be known'], why: 'It is false only when P is true and Q is false.' },
          { ask: 'What is the converse of "if n is divisible by 4, then n is even"?', answers: ['If n is even, then n is divisible by 4', 'If n is odd, then n is not divisible by 4', 'If n is not divisible by 4, then n is odd', 'n is even and divisible by 4'], why: 'The converse changes the order of the two parts. Here it is false: take n = 6.' },
          { ask: 'When is "P and Q" true?', answers: ['Only when both are true', 'When at least one is true', 'Only when both are false', 'When exactly one is true'], why: '"And" needs both.' },
        ],
      },
      {
        title: 'Functions',
        ideas: [
          'A function f from A to B gives every element of A exactly one element of B.',
          'Injective: two different inputs never have the same output. Surjective: every element of B is the output of something.',
          'Bijective means both. Then every element of B comes from exactly one input, so f has an inverse.',
        ],
        questions: [
          { ask: 'f(x) = x², from the real numbers to the real numbers. Is it injective?', answers: ['No, because f(2) = f(-2)', 'Yes, because every x has one square', 'Yes, because squares are positive', 'No, because f(0) = 0'], why: 'Two different inputs, 2 and -2, have the same output.' },
          { ask: 'f(x) = x + 1, from the real numbers to the real numbers, is...', answers: ['bijective', 'injective, not surjective', 'surjective, not injective', 'neither of them'], why: 'Every y comes from exactly one x: y - 1.' },
        ],
        exam: [
          { ask: 'f(n) = 2n, from the integers to the integers, is...', answers: ['injective, not surjective', 'surjective, not injective', 'bijective', 'neither of them'], why: 'Different n give different 2n, but no odd number is reached.' },
          { ask: 'A has 3 elements and B has 2. What can a function from A to B never be?', answers: ['Injective', 'Surjective', 'Constant', 'A function'], why: 'Three inputs, two outputs: two inputs must share one.' },
          { ask: 'A has 2 elements and B has 3. What can a function from A to B never be?', answers: ['Surjective', 'Injective', 'Constant', 'A function'], why: 'Two inputs reach at most two of the three elements.' },
          { ask: 'Which functions have an inverse from B to A?', answers: ['The bijective ones', 'All injective ones', 'All surjective ones', 'All of them'], why: 'Each element of B must come from exactly one element of A.' },
        ],
      },
    ],
    dsa1: [
      {
        title: 'How long does an algorithm take?',
        ideas: [
          'An algorithm is a finite list of clear steps that solves a problem.',
          'Big O tells how the number of steps grows with the size n. Looking once at each of n elements is O(n).',
          'Binary search looks in the middle of a sorted list and throws half of it away each time. That is O(log n): about 10 steps for 1,000 elements.',
        ],
        questions: [
          { ask: 'You add up the n numbers of a list, one after the other. How does the time grow?', answers: ['O(n)', 'O(1)', 'O(log n)', 'O(n²)'], why: 'One step for each number.' },
          { ask: 'What does binary search need?', answers: ['A sorted list', 'A list of even length', 'A list without negative numbers', 'A list of less than 1,000 elements'], why: 'Only in a sorted list does the middle tell in which half to go on.' },
        ],
        exam: [
          { ask: 'A loop of n steps, inside another loop of n steps. How many steps in all?', answers: ['n × n', 'n + n', '2 × n', 'n'], why: 'The inner loop runs completely, n times.' },
          { ask: 'How long does it take to read element number i of an array of n elements?', answers: ['O(1)', 'O(n)', 'O(log n)', 'O(n²)'], why: 'The address is calculated directly, whatever n is.' },
          { ask: 'You look for a value in an unsorted list of n elements. In the worst case you look at...', answers: ['n elements', 'n / 2 elements', 'log n elements', '1 element'], why: 'It can be the last one, or not be there at all.' },
          { ask: 'Binary search in 1,000,000 sorted elements takes at most about...', answers: ['20 steps', '100 steps', '1,000 steps', '500,000 steps'], why: '2 to the power of 20 is a little more than 1,000,000.' },
          { ask: 'For large n, which one grows the slowest?', answers: ['log n', 'n', 'n log n', 'n²'], why: 'Each time n doubles, log n only grows by a constant.' },
          { ask: 'An algorithm takes n² steps. You double n. The steps become...', answers: ['4 times as many', '2 times as many', '8 times as many', 'n times as many'], why: '(2n)² = 4n².' },
        ],
      },
    ],
  },
};

import test from "node:test";
import assert from "node:assert/strict";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { QuizService } from "../src/services/quizService.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "..", ".env") });

const REQUIRED_TOPICS = [
  {
    query: "Machine Learning",
    expectedKeywords: /(machine learning|supervised|unsupervised|regression|classification|clustering|overfitting|underfitting|gradient|model|training|feature|decision tree|svm|cross-validation|regularization|bias|variance)/i,
    forbiddenKeywords: /(\bjava\b|\bextends\b|\bsuperclass\b|\bsubclass\b|\b1nf\b|\b3nf\b|\bbcnf\b|\bcoffman\b|\bthree-way handshake\b)/i,
  },
  {
    query: "Neural Networks",
    expectedKeywords: /(neural|neuron|perceptron|activation|relu|sigmoid|tanh|softmax|backpropagation|hidden layer|weight|bias|cnn|rnn|lstm|dropout|gradient|loss|feedforward|epoch)/i,
    forbiddenKeywords: /(\bjava\b|\bextends\b|\bsuperclass\b|\b1nf\b|\b3nf\b|\bbanker'?s algorithm\b|\bthree-way handshake\b)/i,
  },
  {
    query: "DBMS Normalization",
    expectedKeywords: /(dbms|normal|1nf|2nf|3nf|bcnf|4nf|functional dependency|partial dependency|transitive dependency|anomaly|redundancy|candidate key|primary key|superkey|relation|database|decomposition|atomic)/i,
    forbiddenKeywords: /(\bjava\b|\bextends\b|\bbackpropagation\b|\bperceptron\b|\bcoffman\b|\bthree-way handshake\b)/i,
  },
  {
    query: "Java Inheritance",
    expectedKeywords: /(java|inheritance|extends|super|superclass|subclass|overriding|override|polymorphism|parent class|child class|interface|abstract|constructor|final|protected|object)/i,
    forbiddenKeywords: /(\b1nf\b|\b3nf\b|\bbcnf\b|\bbackpropagation\b|\bcoffman\b|\bthree-way handshake\b|\bpython\b)/i,
  },
  {
    query: "Python Functions",
    expectedKeywords: /(python|def\b|function|return|yield|lambda|parameter|argument|args|kwargs|scope|closure|decorator|recursion|docstring|default)/i,
    forbiddenKeywords: /(\bjava\b|\bextends\b|\bsuperclass\b|\b1nf\b|\b3nf\b|\bcoffman\b|\bthree-way handshake\b)/i,
  },
  {
    query: "Operating System Deadlocks",
    expectedKeywords: /(deadlock|operating system|mutual exclusion|hold and wait|no preemption|circular wait|coffman|banker|safe state|resource allocation|starvation|preempt|process|mutex|semaphore|lock)/i,
    forbiddenKeywords: /(\bjava\b|\bextends\b|\bsuperclass\b|\b1nf\b|\b3nf\b|\bbackpropagation\b|\bthree-way handshake\b)/i,
  },
  {
    query: "Computer Networks TCP/IP",
    expectedKeywords: /(tcp|ip|tcp\/ip|handshake|syn|ack|transport|network layer|application layer|internet layer|udp|packet|segment|datagram|port|routing|subnet|flow control|congestion|protocol|osi|http|dns)/i,
    forbiddenKeywords: /(\bjava\b|\bextends\b|\bsuperclass\b|\b1nf\b|\b3nf\b|\bbackpropagation\b|\bcoffman\b)/i,
  },
];

test("Strict Topic-Wise AI Practice Quiz Generation", async (t) => {
  for (const spec of REQUIRED_TOPICS) {
    await t.test(`Generates strictly on-topic questions for "${spec.query}" (even if stale Java/Inheritance passed)`, async () => {
      const res = await QuizService.searchAndGenerateQuiz({
        userId: null,
        query: spec.query,
        // Intentionally pass stale subject/topic like the old UI bug did, to verify backend ignores stale defaults!
        subject: "General",
        topic: "Inheritance",
        difficulty: "medium",
        count: 5,
      });

      assert.equal(res.topic, spec.query, `Expected resolved topic "${spec.query}", got "${res.topic}"`);
      assert.equal(res.questions.length, 5, `Expected 5 questions for "${spec.query}"`);
      assert.equal(res._serverMeta.length, 5);

      for (let i = 0; i < res.questions.length; i++) {
        const q = res.questions[i];
        const meta = res._serverMeta[i];
        assert.equal(q.topic, spec.query);
        assert.ok(q.question && q.question.length >= 10, `Q${i + 1} missing text`);
        assert.equal(q.options.length, 4, `Q${i + 1} must have 4 options`);
        assert.equal(new Set(q.options).size, 4, `Q${i + 1} options must be distinct`);
        assert.ok(
          Number.isInteger(meta.correctIndex) && meta.correctIndex >= 0 && meta.correctIndex <= 3,
          `Q${i + 1} invalid correctIndex: ${meta.correctIndex}`
        );
        assert.ok(meta.explanation && meta.explanation.length >= 5, `Q${i + 1} missing explanation`);

        const combined = `${q.question} ${q.options.join(" ")} ${meta.explanation}`;
        assert.match(
          combined,
          spec.expectedKeywords,
          `Q${i + 1} for "${spec.query}" lacks domain keywords: ${q.question}`
        );
        assert.doesNotMatch(
          combined,
          spec.forbiddenKeywords,
          `Q${i + 1} for "${spec.query}" leaked unrelated topic keywords: ${q.question}`
        );
      }

      // Verify quiz evaluation & scoring works seamlessly via _token
      const sampleAnswers = res.questions.map((q, idx) => ({
        id: q.id,
        question: q.question,
        options: q.options,
        selectedIndex: idx < 4 ? res._serverMeta[idx].correctIndex : (res._serverMeta[idx].correctIndex + 1) % 4,
      }));
      const evalResult = await QuizService.submitQuizAttempt("test_user_strict_quiz", {
        topic: res.topic,
        subject: res.subject || "General",
        difficulty: res.difficulty,
        answers: sampleAnswers,
        _token: res._token,
      });
      assert.equal(evalResult.topic, spec.query);
      assert.equal(evalResult.total, 5);
      assert.equal(evalResult.correct, 4);
      assert.equal(evalResult.accuracy, 80);
    });
  }
});

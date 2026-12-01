import mongoose from "mongoose";
import Subject from "../models/Subject.js";
import Topic from "../models/Topic.js";
import QuizQuestion from "../models/QuizQuestion.js";
import LearningResource from "../models/LearningResource.js";

export const SEED_SUBJECTS_AND_TOPICS = [
  {
    name: "Java",
    color: "#e76f51",
    targetDailyMinutes: 60,
    topics: [
      {
        name: "Inheritance",
        slug: "inheritance",
        description: "Class hierarchies, super keyword, method overriding, and code reuse.",
      },
      {
        name: "Polymorphism",
        slug: "polymorphism",
        description: "Static vs dynamic binding, method overloading, virtual methods, and interfaces.",
      },
      {
        name: "Exception Handling",
        slug: "exception-handling",
        description: "Checked vs unchecked exceptions, try-catch-finally, throw, throws, and custom exceptions.",
      },
    ],
  },
  {
    name: "DBMS",
    color: "#2a9d8f",
    targetDailyMinutes: 45,
    topics: [
      {
        name: "Normalization",
        slug: "normalization",
        description: "Functional dependencies, 1NF, 2NF, 3NF, BCNF, and anomaly elimination.",
      },
      {
        name: "SQL",
        slug: "sql",
        description: "Complex queries, joins, aggregations, group by, subqueries, and window functions.",
      },
      {
        name: "Transactions",
        slug: "transactions",
        description: "ACID properties, concurrency control, isolation levels, serializability, and deadlock handling.",
      },
    ],
  },
  {
    name: "Python",
    color: "#3a86ff",
    targetDailyMinutes: 60,
    topics: [
      {
        name: "Functions",
        slug: "functions",
        description: "Def, arguments, kwargs, lambdas, closures, scopes, and decorators.",
      },
      {
        name: "Lists",
        slug: "lists",
        description: "Indexing, slicing, list comprehensions, mutations, and time complexities.",
      },
      {
        name: "Dictionaries",
        slug: "dictionaries",
        description: "Hash-table lookup, dict comprehension, key-value mappings, and get/setdefault operations.",
      },
    ],
  },
];

export const SEED_QUIZ_QUESTIONS = [
  // --- JAVA: INHERITANCE ---
  {
    subject: "Java",
    topic: "Inheritance",
    difficulty: "easy",
    question: "Which keyword in Java is used to inherit a class?",
    options: ["implement", "extends", "inherits", "super"],
    correctIndex: 1,
    explanation: "In Java, the 'extends' keyword is used to inherit properties and methods from a superclass.",
    sourceReference: "Oracle Java SE Language Specification §8.1.4",
    verified: true,
  },
  {
    subject: "Java",
    topic: "Inheritance",
    difficulty: "medium",
    question: "What happens if a subclass defines a method with the same signature and return type as a method in its superclass?",
    options: [
      "The method is overloaded",
      "The method is overridden",
      "A compilation error occurs",
      "Both methods run sequentially",
    ],
    correctIndex: 1,
    explanation: "Providing a specific implementation of a method that is already defined by its superclass is method overriding.",
    sourceReference: "Effective Java Item 52",
    verified: true,
  },
  {
    subject: "Java",
    topic: "Inheritance",
    difficulty: "hard",
    question: "Can constructors in a superclass be inherited by a subclass in Java?",
    options: [
      "Yes, all constructors are inherited directly",
      "No, constructors are not members and are not inherited, but can be invoked via super()",
      "Only public constructors are inherited",
      "Only the default zero-argument constructor is inherited",
    ],
    correctIndex: 1,
    explanation: "Constructors are not members of a class and therefore cannot be inherited. Subclass constructors invoke superclass constructors using super().",
    sourceReference: "Oracle Java Documentation - Constructing Objects",
    verified: true,
  },

  // --- JAVA: POLYMORPHISM ---
  {
    subject: "Java",
    topic: "Polymorphism",
    difficulty: "easy",
    question: "Which type of polymorphism is achieved through method overloading in Java?",
    options: [
      "Compile-time (static) polymorphism",
      "Run-time (dynamic) polymorphism",
      "Inheritance polymorphism",
      "Structural polymorphism",
    ],
    correctIndex: 0,
    explanation: "Method overloading is resolved at compile time based on parameter types, representing compile-time or static polymorphism.",
    sourceReference: "Java Complete Reference Ch. 8",
    verified: true,
  },
  {
    subject: "Java",
    topic: "Polymorphism",
    difficulty: "medium",
    question: "Given 'Animal a = new Dog(); a.makeSound();' where Dog overrides makeSound(), which method executes at runtime?",
    options: [
      "Animal's makeSound() because the reference type is Animal",
      "Dog's makeSound() due to dynamic method dispatch",
      "Throws a ClassCastException",
      "Neither, it fails to compile",
    ],
    correctIndex: 1,
    explanation: "In Java, non-static method calls are resolved based on the actual object type at runtime (dynamic method dispatch), so Dog's method executes.",
    sourceReference: "Oracle Java SE - Virtual Method Invocation",
    verified: true,
  },
  {
    subject: "Java",
    topic: "Polymorphism",
    difficulty: "hard",
    question: "Can private or final methods be overridden polymorphically in Java subclasses?",
    options: [
      "Yes, with the @Override annotation",
      "No, final methods cannot be overridden and private methods are not visible to subclasses",
      "Only private methods can be overridden",
      "Only if marked with dynamic dispatch",
    ],
    correctIndex: 1,
    explanation: "A final method cannot be modified or overridden. A private method is not visible outside its class, so any method with the same name in a subclass is considered an independent method.",
    sourceReference: "Effective Java Item 19",
    verified: true,
  },

  // --- JAVA: EXCEPTION HANDLING ---
  {
    subject: "Java",
    topic: "Exception Handling",
    difficulty: "easy",
    question: "Which block in a try-catch structure always executes regardless of whether an exception is thrown?",
    options: ["catch", "finally", "throws", "ensure"],
    correctIndex: 1,
    explanation: "The 'finally' block always executes after try and catch blocks, making it ideal for resource cleanup, unless the JVM exits.",
    sourceReference: "Oracle Java SE - The finally Block",
    verified: true,
  },
  {
    subject: "Java",
    topic: "Exception Handling",
    difficulty: "medium",
    question: "Which of the following is an example of an unchecked (runtime) exception in Java?",
    options: ["IOException", "SQLException", "NullPointerException", "ClassNotFoundException"],
    correctIndex: 2,
    explanation: "NullPointerException subclasses RuntimeException and is therefore an unchecked exception that the compiler does not force methods to declare.",
    sourceReference: "Java SE API Specification - java.lang.RuntimeException",
    verified: true,
  },
  {
    subject: "Java",
    topic: "Exception Handling",
    difficulty: "hard",
    question: "What is the primary benefit of the try-with-resources statement introduced in Java 7?",
    options: [
      "It catches all exceptions automatically without catch blocks",
      "It automatically closes resources implementing AutoCloseable even if exceptions occur",
      "It suppresses all runtime errors during database queries",
      "It increases garbage collection frequency",
    ],
    correctIndex: 1,
    explanation: "Try-with-resources guarantees that any resource implementing java.lang.AutoCloseable is closed cleanly upon exiting the statement.",
    sourceReference: "Oracle Java - The try-with-resources Statement",
    verified: true,
  },

  // --- DBMS: NORMALIZATION ---
  {
    subject: "DBMS",
    topic: "Normalization",
    difficulty: "easy",
    question: "A relation is in First Normal Form (1NF) if and only if:",
    options: [
      "It has no transitive dependencies",
      "All attribute values are atomic and there are no repeating groups",
      "Every non-prime attribute is fully functionally dependent on every candidate key",
      "Every determinant is a candidate key",
    ],
    correctIndex: 1,
    explanation: "1NF requires that all column values are atomic (indivisible) and that each record is uniquely identifiable without repeating groups.",
    sourceReference: "Database System Concepts - Silberschatz & Korth Ch. 8",
    verified: true,
  },
  {
    subject: "DBMS",
    topic: "Normalization",
    difficulty: "medium",
    question: "Second Normal Form (2NF) eliminates which type of dependency?",
    options: [
      "Transitive dependency",
      "Partial functional dependency on candidate keys",
      "Multivalued dependency",
      "Join dependency",
    ],
    correctIndex: 1,
    explanation: "2NF requires the relation to be in 1NF and that no non-prime attribute depends on a proper subset of any candidate key (no partial dependencies).",
    sourceReference: "Fundamentals of Database Systems - Elmasri & Navathe",
    verified: true,
  },
  {
    subject: "DBMS",
    topic: "Normalization",
    difficulty: "hard",
    question: "What is the defining condition for Boyce-Codd Normal Form (BCNF)?",
    options: [
      "Every determinant X in a functional dependency X -> Y must be a superkey",
      "All non-key attributes must be independent of one another",
      "No transitive functional dependencies exist for any prime attribute",
      "Relations must contain at most two attributes",
    ],
    correctIndex: 0,
    explanation: "A relation schema R is in BCNF with respect to a set F of functional dependencies if for all functional dependencies X -> Y in F+, either Y is a subset of X or X is a superkey.",
    sourceReference: "Database System Concepts - BCNF Definitions",
    verified: true,
  },

  // --- DBMS: SQL ---
  {
    subject: "DBMS",
    topic: "SQL",
    difficulty: "easy",
    question: "Which SQL clause is used to filter aggregate query results grouped by GROUP BY?",
    options: ["WHERE", "HAVING", "FILTER", "ORDER BY"],
    correctIndex: 1,
    explanation: "WHERE filters individual rows before grouping, while HAVING filters grouped results after aggregation.",
    sourceReference: "ANSI SQL-92 Standard",
    verified: true,
  },
  {
    subject: "DBMS",
    topic: "SQL",
    difficulty: "medium",
    question: "What does an LEFT OUTER JOIN return?",
    options: [
      "Only matching rows from both tables",
      "All rows from the left table and matched rows from the right table (with NULLs for non-matches)",
      "All rows from both tables unconditionally",
      "Rows that exist exclusively in the left table with no right match",
    ],
    correctIndex: 1,
    explanation: "A LEFT OUTER JOIN returns all rows from the left table; where matches exist in the right table they are joined, otherwise NULLs are supplied.",
    sourceReference: "SQL: The Complete Reference",
    verified: true,
  },
  {
    subject: "DBMS",
    topic: "SQL",
    difficulty: "hard",
    question: "What distinguishes the DENSE_RANK() window function from the RANK() function in SQL?",
    options: [
      "DENSE_RANK() leaves gaps in sequence ranks after duplicate values",
      "DENSE_RANK() does not leave gaps in rankings after ties",
      "RANK() only operates on numerical values",
      "DENSE_RANK() requires an unbounded preceding frame specification",
    ],
    correctIndex: 1,
    explanation: "RANK() skips numbers following ties (e.g., 1, 2, 2, 4), while DENSE_RANK() numbers sequentially without gaps (e.g., 1, 2, 2, 3).",
    sourceReference: "ISO/IEC 9075:2016 SQL Standard",
    verified: true,
  },

  // --- DBMS: TRANSACTIONS ---
  {
    subject: "DBMS",
    topic: "Transactions",
    difficulty: "easy",
    question: "What does the 'A' in ACID transaction properties stand for?",
    options: ["Asynchronous", "Atomicity", "Availability", "Authentication"],
    correctIndex: 1,
    explanation: "Atomicity ensures that all operations in a transaction complete successfully, or all changes are rolled back completely ('all or nothing').",
    sourceReference: "Gray & Reuter - Transaction Processing",
    verified: true,
  },
  {
    subject: "DBMS",
    topic: "Transactions",
    difficulty: "medium",
    question: "Which isolation level prevents Dirty Reads and Non-Repeatable Reads, but may still permit Phantom Reads in standard ANSI SQL?",
    options: ["Read Uncommitted", "Read Committed", "Repeatable Read", "Serializable"],
    correctIndex: 2,
    explanation: "Repeatable Read ensures that any data read cannot change during the transaction, preventing dirty and non-repeatable reads; phantom rows can still appear in ANSI standard.",
    sourceReference: "ANSI/ISO SQL Isolation Levels",
    verified: true,
  },
  {
    subject: "DBMS",
    topic: "Transactions",
    difficulty: "hard",
    question: "What is the primary guarantee of the Two-Phase Locking (2PL) protocol in concurrency control?",
    options: [
      "It guarantees freedom from deadlocks",
      "It guarantees conflict serializability of schedules",
      "It prevents all cascading aborts automatically",
      "It minimizes transaction wait times",
    ],
    correctIndex: 1,
    explanation: "The Two-Phase Locking (2PL) protocol guarantees that any allowable schedule of transactions is conflict serializable. It does not prevent deadlocks.",
    sourceReference: "Principles of Transaction Database Systems",
    verified: true,
  },

  // --- PYTHON: FUNCTIONS ---
  {
    subject: "Python",
    topic: "Functions",
    difficulty: "easy",
    question: "What syntax is used to accept an arbitrary number of keyword arguments in a Python function definition?",
    options: ["*args", "**kwargs", "&kwargs", "...params"],
    correctIndex: 1,
    explanation: "The **kwargs syntax allows a function to accept any number of keyword arguments passed as a dictionary.",
    sourceReference: "Python 3 Official Documentation - Functions",
    verified: true,
  },
  {
    subject: "Python",
    topic: "Functions",
    difficulty: "medium",
    question: "Why should you avoid using mutable default arguments like 'def append_to(val, lst=[])' in Python?",
    options: [
      "It causes a SyntaxError at compile time",
      "The default list is created once at function definition and shared across all calls",
      "Python automatically converts mutable defaults to tuples",
      "It decreases memory performance by forcing a shallow copy",
    ],
    correctIndex: 1,
    explanation: "Python evaluates default parameter expressions once when the function is defined. If a mutable object like a list is modified, the change persists across subsequent calls.",
    sourceReference: "Python Anti-Patterns & Hitchhiker's Guide to Python",
    verified: true,
  },
  {
    subject: "Python",
    topic: "Functions",
    difficulty: "hard",
    question: "What is a closure in Python?",
    options: [
      "A function that automatically terminates when variables go out of scope",
      "An inner function that retains access to variables from its enclosing lexical scope even after the outer function has finished executing",
      "A special method invoked when a class instance is garbage collected",
      "A decorator that caches function results using functools.lru_cache",
    ],
    correctIndex: 1,
    explanation: "A closure is a function object that remembers values in enclosing scopes even if they are not present in memory.",
    sourceReference: "Fluent Python Ch. 7 - Closures and Decorators",
    verified: true,
  },

  // --- PYTHON: LISTS ---
  {
    subject: "Python",
    topic: "Lists",
    difficulty: "easy",
    question: "What is the average time complexity of appending an element to the end of a Python list (list.append)?",
    options: ["O(1) amortized", "O(n)", "O(log n)", "O(n^2)"],
    correctIndex: 0,
    explanation: "Python lists are dynamically allocated arrays. Appending to the end runs in amortized O(1) time.",
    sourceReference: "Python TimeComplexity Wiki",
    verified: true,
  },
  {
    subject: "Python",
    topic: "Lists",
    difficulty: "medium",
    question: "What is the result of the slice operation 'nums[1:4]' on the list nums = [10, 20, 30, 40, 50]?",
    options: ["[10, 20, 30]", "[20, 30, 40]", "[20, 30, 40, 50]", "[10, 20, 30, 40]"],
    correctIndex: 1,
    explanation: "Slice starts at index 1 (inclusive, element 20) and stops at index 4 (exclusive, elements at index 1, 2, 3), returning [20, 30, 40].",
    sourceReference: "Python Reference Manual - Sequence Types",
    verified: true,
  },
  {
    subject: "Python",
    topic: "Lists",
    difficulty: "hard",
    question: "What distinguishes a shallow copy from a deep copy when copying a list containing nested lists in Python?",
    options: [
      "A shallow copy copies objects recursively; deep copy copies references only",
      "A shallow copy constructs a new compound object and inserts references to the original child objects; deep copy copies child objects recursively",
      "Shallow copy is only valid for tuples",
      "There is no difference in Python 3.12+",
    ],
    correctIndex: 1,
    explanation: "copy.copy() creates a new outer collection referencing the same child elements, so modifying a nested list affects both. copy.deepcopy() recursively duplicates all nested items.",
    sourceReference: "Python Documentation - copy module",
    verified: true,
  },

  // --- PYTHON: DICTIONARIES ---
  {
    subject: "Python",
    topic: "Dictionaries",
    difficulty: "easy",
    question: "What happens when you access a non-existent key in a Python dictionary using 'dict[key]' vs 'dict.get(key)'?",
    options: [
      "Both return None",
      "dict[key] raises KeyError, while dict.get(key) returns None by default",
      "Both raise KeyError",
      "dict[key] creates the key with default value 0",
    ],
    correctIndex: 1,
    explanation: "Bracket indexing raises a KeyError if the key is missing, whereas .get() returns None (or a specified default value) safely.",
    sourceReference: "Python Data Structures - Mapping Types",
    verified: true,
  },
  {
    subject: "Python",
    topic: "Dictionaries",
    difficulty: "medium",
    question: "Which of the following data types can be used as a dictionary key in Python?",
    options: [
      "A list: [1, 2]",
      "A dictionary: {'a': 1}",
      "A tuple containing only immutable objects: (1, 'apple')",
      "A set: {1, 2, 3}",
    ],
    correctIndex: 2,
    explanation: "Dictionary keys must be hashable and immutable. Lists, sets, and dictionaries are mutable and unhashable, whereas a tuple of immutables is hashable.",
    sourceReference: "Python Data Model - Hashable Types",
    verified: true,
  },
  {
    subject: "Python",
    topic: "Dictionaries",
    difficulty: "hard",
    question: "What is the average time complexity for key lookup and insertion in a Python dictionary?",
    options: ["O(log n)", "O(1)", "O(n)", "O(n log n)"],
    correctIndex: 1,
    explanation: "Python dictionaries use a hash table implementation with open addressing, providing average O(1) time complexity for lookup, insertion, and deletion.",
    sourceReference: "Raymond Hettinger - Modern Dictionaries by the Numbers",
    verified: true,
  },
];

export const SEED_LEARNING_RESOURCES = [
  // Java Resources
  {
    title: "Oracle Java SE Inheritance & Overriding Tutorial",
    subject: "Java",
    topic: "Inheritance",
    resourceType: "documentation",
    verifiedUrl: "https://docs.oracle.com/javase/tutorial/java/IandI/subclasses.html",
    description: "Official guide on class hierarchies, superclass constructors, and method overriding rules.",
    isVerified: true,
    estimatedDurationMinutes: 20,
    difficulty: "beginner",
  },
  {
    title: "Java Polymorphism & Dynamic Method Dispatch Guide",
    subject: "Java",
    topic: "Polymorphism",
    resourceType: "article",
    verifiedUrl: "https://docs.oracle.com/javase/tutorial/java/IandI/polymorphism.html",
    description: "In-depth overview of runtime polymorphism, interface polymorphism, and virtual method resolution.",
    isVerified: true,
    estimatedDurationMinutes: 25,
    difficulty: "intermediate",
  },
  {
    title: "Exception Handling Best Practices & Try-With-Resources",
    subject: "Java",
    topic: "Exception Handling",
    resourceType: "documentation",
    verifiedUrl: "https://docs.oracle.com/javase/tutorial/essential/exceptions/",
    description: "Comprehensive guide on checked vs unchecked exceptions, custom exception design, and resource safety.",
    isVerified: true,
    estimatedDurationMinutes: 20,
    difficulty: "intermediate",
  },

  // DBMS Resources
  {
    title: "Database Normalization (1NF, 2NF, 3NF, BCNF) Reference",
    subject: "DBMS",
    topic: "Normalization",
    resourceType: "documentation",
    verifiedUrl: "https://en.wikipedia.org/wiki/Database_normalization",
    description: "Formal criteria for decomposing relational schemas to prevent insertion, update, and deletion anomalies.",
    isVerified: true,
    estimatedDurationMinutes: 30,
    difficulty: "intermediate",
  },
  {
    title: "SQL Joins, Aggregations & Window Functions Cheatsheet",
    subject: "DBMS",
    topic: "SQL",
    resourceType: "cheatsheet",
    verifiedUrl: "https://modern-sql.com/concept/overview",
    description: "Practical reference for advanced joins, subqueries, grouping sets, and analytical window functions.",
    isVerified: true,
    estimatedDurationMinutes: 25,
    difficulty: "intermediate",
  },
  {
    title: "ACID Properties & Concurrency Control in RDBMS",
    subject: "DBMS",
    topic: "Transactions",
    resourceType: "article",
    verifiedUrl: "https://en.wikipedia.org/wiki/ACID",
    description: "Detailed breakdown of atomicity, consistency, isolation levels, serializability, and two-phase locking.",
    isVerified: true,
    estimatedDurationMinutes: 25,
    difficulty: "advanced",
  },

  // Python Resources
  {
    title: "Python 3 Official Functions & Decorators Guide",
    subject: "Python",
    topic: "Functions",
    resourceType: "documentation",
    verifiedUrl: "https://docs.python.org/3/tutorial/controlflow.html#defining-functions",
    description: "Core syntax for positional, keyword, arbitrary arguments, lambda expressions, and scope resolution.",
    isVerified: true,
    estimatedDurationMinutes: 20,
    difficulty: "beginner",
  },
  {
    title: "Python Lists Mastery & Performance Guidelines",
    subject: "Python",
    topic: "Lists",
    resourceType: "tutorial",
    verifiedUrl: "https://docs.python.org/3/tutorial/datastructures.html#more-on-lists",
    description: "List comprehensions, memory slicing, mutating methods, and time-complexity best practices.",
    isVerified: true,
    estimatedDurationMinutes: 20,
    difficulty: "beginner",
  },
  {
    title: "Python Dictionaries & Hash Tables Internal Architecture",
    subject: "Python",
    topic: "Dictionaries",
    resourceType: "article",
    verifiedUrl: "https://docs.python.org/3/tutorial/datastructures.html#dictionaries",
    description: "Key hashing, collision resolution, dictionary views, comprehensions, and safe lookups.",
    isVerified: true,
    estimatedDurationMinutes: 25,
    difficulty: "intermediate",
  },
];

export async function seedStudySenseCoreData() {
  console.log("Seeding StudySense Core Curriculum & Verified Quiz Content...");

  // 1. Seed Subjects & Topics
  for (const s of SEED_SUBJECTS_AND_TOPICS) {
    let subject = await Subject.findOne({ name: s.name });
    if (!subject) {
      subject = await Subject.create({
        name: s.name,
        color: s.color,
        targetDailyMinutes: s.targetDailyMinutes,
      });
      console.log(`Created subject: ${s.name}`);
    }

    for (let i = 0; i < s.topics.length; i++) {
      const t = s.topics[i];
      await Topic.findOneAndUpdate(
        { subjectName: s.name, name: t.name },
        {
          subjectId: subject._id || subject.id,
          subjectName: s.name,
          name: t.name,
          slug: t.slug,
          description: t.description,
          order: i + 1,
        },
        { upsert: true, new: true }
      );
    }
  }

  // 2. Seed Verified Quiz Questions
  for (const q of SEED_QUIZ_QUESTIONS) {
    await QuizQuestion.findOneAndUpdate(
      { subject: q.subject, topic: q.topic, question: q.question },
      q,
      { upsert: true, new: true }
    );
  }
  console.log(`Seeded ${SEED_QUIZ_QUESTIONS.length} verified quiz questions.`);

  // 3. Seed Verified Learning Resources
  for (const r of SEED_LEARNING_RESOURCES) {
    await LearningResource.findOneAndUpdate(
      { subject: r.subject, topic: r.topic, title: r.title },
      r,
      { upsert: true, new: true }
    );
  }
  console.log(`Seeded ${SEED_LEARNING_RESOURCES.length} verified learning resources.`);
}

import sys
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from helpers import *

Q = question

topic = {
    'id': 'l1-t1', 'level': 1, 'order': 1,
    'title': 'Introduction to Java, the JDK, JVM, JRE and your first program',
    'summary': 'Learn what Java is, how source code becomes a running program, and write, compile and run your first Java program.',
    'minutes': 25,
    'objectives': [
        'Explain what Java is and where it is used.',
        'Describe the roles of the JDK, the JRE and the JVM.',
        'Follow the path from source code to bytecode to a running program.',
        'Write, compile and run a Hello World program.',
        'Print text with print and println, using escape sequences and comments.',
    ],
    'intro': [
        'Java is a general-purpose programming language first released in 1995. It runs banking systems, Android apps, web servers, games such as Minecraft, and large data platforms. It is popular with beginners because it is strict and clear: the compiler tells you about many mistakes before your program ever runs.',
        'In this lesson you will set up the tools, learn how Java turns the text you type into a running program, and write your first program. Nothing here is hard, but every later lesson builds on it, so take your time with the vocabulary.',
    ],
    'sections': [
        section('What makes Java different',
            p('Most programming languages are either **compiled** into machine code for one kind of computer, or **interpreted** line by line. Java does something in between. Your code is compiled once into a neutral format called **bytecode**. A program called the **Java Virtual Machine (JVM)** then runs that bytecode on whatever computer you have.'),
            p('Because every common operating system has a JVM, the same compiled Java program runs on Windows, macOS and Linux without changes. People call this "write once, run anywhere".'),
            ul('**Strongly typed:** every variable has a type, and the compiler checks that you use it correctly.',
               '**Object-oriented:** programs are organised into classes and objects (you will learn this in Level 2).',
               '**Large ecosystem:** thousands of free libraries and tools, and a huge community.',
               '**Backward compatible:** code written many years ago still runs on modern Java.')),
        section('JDK, JRE and JVM',
            p('Three names appear in every Java tutorial. They are layers, and each one contains the next.'),
            table(['Name', 'Stands for', 'What it contains', 'Who needs it'],
                  ['`JVM`', 'Java Virtual Machine', 'The engine that loads and runs bytecode.', 'Everyone, but you rarely touch it directly.'],
                  ['`JRE`', 'Java Runtime Environment', 'The JVM plus the standard class libraries.', 'Anyone who only runs Java programs.'],
                  ['`JDK`', 'Java Development Kit', 'The JRE plus the compiler (`javac`) and developer tools.', 'Anyone who writes Java programs. This is what you install.']),
            note('tip', 'Install the JDK. It already contains everything the JRE and JVM provide. Modern JDKs no longer ship a separate JRE download, but the idea is still used in documentation and job descriptions.'),
            note('version', 'Java releases come every six months. Versions 8, 11, 17, 21 and 25 are long-term support (LTS) releases that companies keep for years. Everything in Level 1 works on Java 8 or newer unless a lesson says otherwise.')),
        section('From source code to a running program',
            p('A Java file ends in `.java` and is called **source code**. Running it takes two steps.'),
            ol('**Compile.** The compiler `javac` reads `Main.java`, checks it for mistakes, and writes `Main.class`. This file contains bytecode.',
               '**Run.** The command `java Main` starts the JVM, which loads `Main.class` and executes it.'),
            code('''
            javac Main.java
            java Main
            ''', 'Compile, then run. Do not write ".class" in the second command.'),
            p('While the program runs, the JVM includes a **JIT (just-in-time) compiler**. It notices which parts of your bytecode run often and translates them into fast machine code on the fly. This is why Java programs are quick even though they run through a virtual machine.'),
            note('version', 'Since Java 11 you can also run a single source file in one step with `java Main.java`. The compile step happens in memory. This is handy for small experiments, but real projects still use `javac`.')),
        section('The anatomy of your first program',
            p('Here is the smallest useful Java program. Read it slowly, because every Java program has the same outline.'),
            code('''
            public class Main {
                public static void main(String[] args) {
                    System.out.println("Hello, Java!");
                }
            }
            '''),
            ul('`public class Main` declares a **class** named `Main`. All Java code lives inside classes. A public class must be saved in a file with the same name, so this one goes in `Main.java`.',
               '`public static void main(String[] args)` is the **entry point**. When you run the program, the JVM looks for exactly this line and starts there. Copy it exactly for now; each word will be explained in later lessons.',
               '`System.out.println("Hello, Java!");` prints text on the screen and moves to a new line.',
               'Curly braces `{ }` group code into **blocks**. Every opening brace needs a matching closing brace.',
               'A **statement** is one instruction. Most statements end with a semicolon `;`.'),
            note('warning', 'Java is case-sensitive. `System` is not the same as `system`, and `main` is not the same as `Main`. Most beginner errors in the first week are a wrong capital letter or a missing semicolon.')),
        section('Printing text',
            p('`System.out.println` prints its argument and then starts a new line. `System.out.print` prints and stays on the same line. Text must be inside **double quotes**; Java calls text a **String**.'),
            p('Some characters need help. A backslash starts an **escape sequence**, which lets you write characters that are hard to type directly.'),
            table(['Escape', 'Meaning', 'Example', 'Prints'],
                  ['`\\n`', 'New line', '`"A\\nB"`', 'A, then B on the next line'],
                  ['`\\t`', 'Tab', '`"A\\tB"`', 'A, a gap, then B'],
                  ['`\\"`', 'A double quote', '`"Say \\"hi\\""`', 'Say "hi"'],
                  ['`\\\\`', 'A backslash', '`"C:\\\\java"`', 'C:\\java']),
            note('tip', 'You can print an empty line with `System.out.println();`. With no argument it only moves to the next line.')),
        section('Comments',
            p('A **comment** is a note for humans. The compiler ignores it completely. Use comments to explain why code does something, and to temporarily switch off a line while you experiment.'),
            ul('`// text` is a single-line comment. It runs to the end of the line.',
               '`/* text */` is a block comment. It can span many lines.',
               '`/** text */` is a documentation comment used by the Javadoc tool. You will meet it in later levels.')),
        section('Setting up your tools',
            ol('Download a JDK (for example from Adoptium, Oracle or your system package manager) and install it.',
               'Open a terminal and run `java -version` and `javac -version`. Both should print a version number. If `javac` is not found, you installed a JRE or the JDK is not on your PATH.',
               'Install an editor such as VS Code (with the "Extension Pack for Java") or IntelliJ IDEA Community Edition.',
               'Create a file named `Main.java`, paste the program above, then compile and run it. Or use the editor on this site: it runs your code on a real Java compiler.')),
    ],
    'examples': [
        example('hello', 'Hello, Java!', 'The classic first program. It prints two lines.', '''
            public class Main {
                public static void main(String[] args) {
                    System.out.println("Hello, Java!");
                    System.out.println("I am learning to code.");
                }
            }
            ''', 'Hello, Java!\nI am learning to code.', notes=[
                (1, 'Declares the class `Main`. The file must be called `Main.java`.'),
                (2, 'The `main` method. The JVM starts running your program here.'),
                ('3-4', 'Two statements. Each `println` prints its text and then moves to a new line, so the two sentences appear on separate lines.'),
                ('5-6', 'The closing braces end the method and then the class.'),
            ]),
        example('print-vs-println', 'print and println', 'print keeps the cursor on the same line, println moves to the next one.', '''
            public class Main {
                public static void main(String[] args) {
                    System.out.print("Hello ");
                    System.out.print("World");
                    System.out.println("!");
                    System.out.println("Next line");
                }
            }
            ''', 'Hello World!\nNext line', notes=[
                ('3-4', '`print` writes "Hello " and then "World" without starting a new line, so they join as `Hello World`.'),
                (5, '`println("!")` adds the exclamation mark and then ends the line.'),
                (6, 'Because the previous line ended, this text starts on a new line.'),
            ]),
        example('escapes-and-comments', 'Escapes and comments', 'Special characters inside text, and two kinds of comment.', '''
            public class Main {
                public static void main(String[] args) {
                    // A single-line comment: Java ignores it
                    /* A block comment
                       can span several lines */
                    System.out.println("She said \\"hi\\"");
                    System.out.println("Name:\\tSam");
                    System.out.println("Line one\\nLine two");
                    System.out.println("C:\\\\java");
                }
            }
            ''', 'She said "hi"\nName:\tSam\nLine one\nLine two\nC:\\java', notes=[
                (3, 'A comment. Nothing on this line affects the program.'),
                ('4-5', 'A block comment that spans two lines.'),
                (6, '`\\"` puts a double quote inside the text without ending it.'),
                (7, '`\\t` inserts a tab between "Name:" and "Sam".'),
                (8, '`\\n` ends the line in the middle of the text, so the output has two lines.'),
                (9, 'To print one backslash you must write two, because a single backslash starts an escape sequence.'),
            ]),
    ],
    'mistakes': [
        mistake('Wrong capital letters', '''
            system.out.println("Hi");
            ''', '''
            System.out.println("Hi");
            ''', 'Java is case-sensitive. The class is called `System` with a capital S. With a lowercase s the compiler reports "package system does not exist". Always copy the capitalisation exactly.'),
        mistake('Forgetting the semicolon', '''
            System.out.println("Hi")
            ''', '''
            System.out.println("Hi");
            ''', 'Most statements must end with `;`. The compiler reports "\';\' expected" and points at the end of the line before the real problem. Check the line above the one the error names.'),
        mistake('File name does not match the public class', '''
            // saved as Hello.java
            public class Main {
                public static void main(String[] args) { }
            }
            ''', '''
            // saved as Main.java
            public class Main {
                public static void main(String[] args) { }
            }
            ''', 'A public class must live in a file with exactly the same name. Otherwise javac says "class Main is public, should be declared in a file named Main.java". Rename the file or the class so they match.'),
        mistake('Using single quotes for text', '''
            System.out.println('Hello');
            ''', '''
            System.out.println("Hello");
            ''', 'Single quotes are for one character only (the `char` type). Text of several characters needs double quotes. With single quotes the compiler complains about an "unclosed character literal".'),
    ],
    'exercises': [
        exercise('e1', 'Business card', 'Write a program that prints exactly three lines: your name (use "Ada Lovelace" for this exercise), the text "Java Student", and the text "Hello from CodePath Academy!".', '''
            public class Main {
                public static void main(String[] args) {
                    // Print the three lines here
                }
            }
            ''', '''
            public class Main {
                public static void main(String[] args) {
                    System.out.println("Ada Lovelace");
                    System.out.println("Java Student");
                    System.out.println("Hello from CodePath Academy!");
                }
            }
            ''', 'Ada Lovelace\nJava Student\nHello from CodePath Academy!', 'Use one System.out.println for each line, and put the text in double quotes.'),
        exercise('e2', 'One line, three prints', 'Print the words Java, is and fun on a single line separated by single spaces, so the output is "Java is fun". Use print for the first two words and println for the last one.', '''
            public class Main {
                public static void main(String[] args) {
                    // Use print twice and println once
                }
            }
            ''', '''
            public class Main {
                public static void main(String[] args) {
                    System.out.print("Java ");
                    System.out.print("is ");
                    System.out.println("fun");
                }
            }
            ''', 'Java is fun', 'Put the space inside the quotes: "Java " has a space after the word.'),
        exercise('e3', 'Quotes and a new line', 'Using a single println statement, print the sentence: He said "Java" is great. Then, on the next line, print: Done. The two lines must come from one println call, so you will need an escape sequence.', '''
            public class Main {
                public static void main(String[] args) {
                    // One println with escape sequences
                }
            }
            ''', '''
            public class Main {
                public static void main(String[] args) {
                    System.out.println("He said \\"Java\\" is great.\\nDone.");
                }
            }
            ''', 'He said "Java" is great.\nDone.', 'Use \\" for each quote mark inside the text and \\n where the line should break.'),
    ],
    'summaryPoints': [
        'Java source code (`.java`) is compiled by `javac` into bytecode (`.class`), and the JVM runs the bytecode on any operating system.',
        'The JDK contains the compiler and tools, the JRE contains the JVM and libraries, and the JVM runs the program. Install the JDK to write Java.',
        'Every program needs a class, and execution starts in `public static void main(String[] args)`.',
        '`println` prints and moves to a new line, `print` stays on the line, and escape sequences such as `\\n`, `\\t` and `\\"` insert special characters.',
        'Java is case-sensitive, statements end with `;`, and text goes in double quotes.',
    ],
    'nextStep': 'Next, learn how to store information in variables, choose between data types such as int, double and boolean, and do calculations with operators.',
    'quiz': [
        Q('q1', 'concept', 1, 'What is the main job of the Java Virtual Machine (JVM)?',
          'It loads and runs compiled Java bytecode on the computer.',
          ['It translates Java source code into bytecode.', 'It downloads Java libraries from the internet.', 'It checks the program for spelling mistakes while you type.'], 0,
          'The compiler (`javac`) creates bytecode. The JVM is the engine that executes that bytecode, which is why the same program can run on different operating systems.'),
        Q('q2', 'concept', 1, 'Which package must you install to be able to compile your own Java programs?',
          'The JDK', ['The JRE', 'The JVM only', 'A web browser plugin'], 1,
          'The JDK includes the compiler `javac` and developer tools. The JRE can run programs but cannot compile them.'),
        Q('q3', 'concept', 1, 'What does the Java compiler `javac` produce from Main.java?',
          'A Main.class file containing bytecode', ['A Main.exe file for Windows', 'A Main.txt file with the output', 'A Main.jvm file with machine code'], 2,
          'javac turns source code into bytecode stored in `.class` files. The JVM then runs that bytecode.'),
        Q('q4', 'concept', 1, 'Why can the same compiled Java program run on Windows, macOS and Linux?',
          'Each of them has a JVM that understands the same bytecode.', ['Java source code is rewritten automatically for each system.', 'Every operating system includes the Java compiler.', 'Java programs do not need any runtime support.'], 3,
          'Bytecode is neutral. Each platform provides its own JVM, which understands that bytecode, so the program does not need to be recompiled.'),
        Q('q5', 'output', 1, 'What does this program print?',
          'ABC\nD', ['ABCD', 'A\nB\nC\nD', 'AB\nCD'], 1,
          '`print` does not end the line, so A, B and C join together. `println("C")` prints C and then ends the line, so D appears on the next line.',
          code='''
          public class Main {
              public static void main(String[] args) {
                  System.out.print("A");
                  System.out.print("B");
                  System.out.println("C");
                  System.out.println("D");
              }
          }
          ''', verified=True),
        Q('q6', 'concept', 1, 'A program declares `public class Main`. What must its file be called?',
          'Main.java', ['main.java', 'Program.java', 'Main.class'], 2,
          'A public class must be stored in a file whose name matches the class exactly, including the capital M, plus the `.java` extension.'),
        Q('q7', 'concept', 2, 'What is the difference between the JDK and the JRE?',
          'The JDK adds the compiler and developer tools to what the JRE provides.', ['The JRE adds a compiler to what the JDK provides.', 'The JDK is for Windows and the JRE is for Linux.', 'The JDK runs programs and the JRE writes them.'], 3,
          'The JRE is the JVM plus the standard libraries, which is enough to run programs. The JDK contains all of that plus `javac` and other tools needed to build programs.'),
        Q('q8', 'debug', 2, 'This program does not compile. What is the problem?',
          'The class is written as `system` instead of `System`.', ['`println` must be written in capital letters.', 'The string needs single quotes.', 'The main method is missing a return value.'], 0,
          'Java is case-sensitive. The class that provides `out` is called `System` with a capital S. With a lowercase s the compiler cannot find it.',
          code='''
          public class Main {
              public static void main(String[] args) {
                  system.out.println("Hello");
              }
          }
          '''),
        Q('q9', 'output', 2, 'What does this program print?',
          'One\nTwo', ['One\\nTwo', 'One Two', 'OneTwo'], 2,
          'Inside a string, `\\n` is an escape sequence meaning "new line". It is not printed literally, so the text is split over two lines.',
          code='''
          public class Main {
              public static void main(String[] args) {
                  System.out.println("One\\nTwo");
              }
          }
          ''', verified=True),
        Q('q10', 'debug', 2, 'The compiler reports "\';\' expected" for this line. What should you do?',
          'Add a semicolon at the end of the statement.', ['Remove the quotation marks.', 'Rename the class to Main.', 'Add the word void before System.'], 1,
          'Statements in Java end with a semicolon. The error means the compiler reached the end of the line without finding one.',
          code='''
          System.out.println("Hi")
          '''),
        Q('q11', 'concept', 2, 'Where does the JVM begin running your program?',
          'In the main method', ['In the first line of the file', 'In the constructor of the first class', 'In the method with the longest body'], 3,
          'The JVM looks for `public static void main(String[] args)` in the class you start and begins executing there.'),
        Q('q12', 'practical', 2, 'Which command compiles a file named Main.java?',
          'javac Main.java', ['java Main.java.class', 'compile Main', 'jvm Main.java'], 0,
          '`javac` is the compiler. It takes the source file name, including `.java`, and produces `Main.class`.'),
        Q('q13', 'output', 2, 'What does this program print?',
          'A\nBC', ['A BC', 'AB\nC', 'ABC'], 1,
          '`print("A")` prints A. `println()` with no argument ends the line. `print("B")` then starts the next line, and `println("C")` adds C and ends that line.',
          code='''
          public class Main {
              public static void main(String[] args) {
                  System.out.print("A");
                  System.out.println();
                  System.out.print("B");
                  System.out.println("C");
              }
          }
          ''', verified=True),
        Q('q14', 'concept', 2, 'What is bytecode?',
          'A compact, platform-neutral instruction set that the JVM executes.', ['The text you type in a .java file.', 'Machine code that only works on the computer that compiled it.', 'A password that protects Java files.'], 2,
          'Bytecode sits between source code and machine code. It is the same on every system, and the JVM turns it into real machine instructions as the program runs.'),
        Q('q15', 'debug', 3, 'A file named Hello.java contains `public class Main`. What happens when you run `javac Hello.java`?',
          'It fails: a public class must be declared in a file with the same name.', ['It compiles and creates Hello.class.', 'It compiles but prints a warning only.', 'It compiles and renames the class to Hello.'], 3,
          'Java requires the file name of a public class to match the class name. The compiler reports that class Main should be declared in a file named Main.java.'),
        Q('q16', 'practical', 3, 'You compiled Main.java successfully. Which command runs the program?',
          'java Main', ['java Main.class', 'javac Main', 'run Main.java'], 0,
          'You give the `java` launcher the class name, without an extension. Writing `Main.class` makes the JVM look for a class called `class` inside a package `Main`.'),
        Q('q17', 'concept', 3, 'What does the JIT compiler inside the JVM do?',
          'It translates frequently used bytecode into machine code while the program runs.', ['It converts .java files into .class files before the program starts.', 'It removes comments from the source code.', 'It checks that every statement ends with a semicolon.'], 2,
          'JIT stands for just-in-time. It watches which bytecode runs often and compiles those parts to fast native code at run time. `javac` is the separate compiler that creates bytecode.'),
        Q('q18', 'output', 3, 'What does this program print?',
          'Start\nEnd', ['Start\nHidden\nEnd', 'Start\nHidden', 'Hidden\nEnd'], 1,
          'The line starting with `//` is a comment, and everything between `/*` and `*/` is a comment too. The compiler ignores both, so only the two active statements run.',
          code='''
          public class Main {
              public static void main(String[] args) {
                  System.out.println("Start");
                  // System.out.println("Hidden");
                  /* System.out.println("Hidden"); */
                  System.out.println("End");
              }
          }
          ''', verified=True),
        Q('q19', 'practical', 3, 'From which Java version can you run a single source file directly with `java Main.java`?',
          'Java 11', ['Java 5', 'Java 8', 'Java 1.0'], 0,
          'Java 11 added launching a single source file without a separate compile step. On Java 8 you must run `javac` first, then `java Main`.'),
        Q('q20', 'concept', 3, 'In `public static void main(String[] args)`, what does the parameter `args` hold?',
          'The command-line arguments given when the program starts.', ['The name of the class being run.', 'The text printed by the program.', 'The compiler error messages.'], 3,
          'If you start the program with `java Main one two`, then `args` is an array containing "one" and "two". It is empty when you give no arguments.'),
    ],
    'glossary': [
        term('Java', 'A general-purpose, object-oriented programming language that compiles to bytecode and runs on the JVM.', 'Language features', 'public class Main { }', ['JVM', 'Bytecode']),
        term('JDK', 'The Java Development Kit: the JRE plus the compiler (javac) and tools for building Java programs.', 'Tooling', 'javac -version', ['JRE', 'javac']),
        term('JRE', 'The Java Runtime Environment: the JVM plus the standard class libraries, enough to run but not compile Java programs.', 'JVM', None, ['JDK', 'JVM']),
        term('JVM', 'The Java Virtual Machine: the program that loads bytecode and executes it on your computer.', 'JVM', 'java Main', ['Bytecode', 'JIT compiler']),
        term('Bytecode', 'The platform-neutral instructions stored in .class files, produced by javac and executed by the JVM.', 'JVM', None, ['JVM', 'javac']),
        term('javac', 'The Java compiler. It reads .java source files, reports errors and writes .class bytecode files.', 'Tooling', 'javac Main.java', ['Compiler', 'Bytecode']),
        term('Compiler', 'A tool that translates source code into another form and reports mistakes in the code.', 'Tooling', None, ['javac']),
        term('Source code', 'The human-readable text of a program, stored in .java files.', 'Syntax', None, ['Bytecode']),
        term('Class', 'The basic building block of Java code. All Java statements live inside a class.', 'Syntax', 'public class Main { }', ['main method']),
        term('main method', 'The entry point of a program, written as public static void main(String[] args). The JVM starts running here.', 'Methods', 'public static void main(String[] args) { }', ['Class', 'Command-line arguments']),
        term('Statement', 'One complete instruction, usually ending with a semicolon.', 'Syntax', 'System.out.println("Hi");', ['Block']),
        term('Block', 'A group of statements wrapped in curly braces, such as the body of a class or method.', 'Syntax', '{ System.out.println("Hi"); }', ['Statement']),
        term('Comment', 'Text that the compiler ignores, written with // for one line or /* */ for several lines.', 'Syntax', '// explain the code', ['Javadoc']),
        term('System.out.println', 'A method that prints its argument to the console and then moves to a new line.', 'I/O', 'System.out.println("Hello");', ['System.out.print']),
        term('System.out.print', 'A method that prints its argument to the console without moving to a new line.', 'I/O', 'System.out.print("Hello ");', ['System.out.println']),
        term('Escape sequence', 'A backslash followed by a character that stands for a special character inside text, such as \\n for a new line.', 'Syntax', '"Line1\\nLine2"', ['String']),
        term('String', 'Text in double quotes. In Java, String is a class, so it starts with a capital letter.', 'Types', '"Hello"', ['Escape sequence']),
        term('JIT compiler', 'The just-in-time compiler inside the JVM that turns frequently used bytecode into machine code while the program runs.', 'JVM', None, ['JVM', 'Bytecode']),
        term('LTS release', 'A long-term support Java version, such as 8, 11, 17, 21 or 25, that receives updates for many years.', 'Tooling', None, ['JDK']),
        term('Command-line arguments', 'Extra values typed after the class name when starting a program. They arrive in the args array of main.', 'Methods', 'java Main one two', ['main method']),
    ],
}

write_topic(topic)

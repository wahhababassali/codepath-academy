from tasks_a import task

task(id='factors', chapter=10, kind='Programming exercise', title='Prime factors with a stack',
 brief=['Write a program that reads a positive integer and displays its smallest factors in decreasing order. For 120 the smallest factors are 5, 3, 2, 2, 2. Store the factors in a `StackOfIntegers` and display them in reverse order by popping.', 'The `StackOfIntegers` class and the program are only partly written. Finish `push`, `pop` and `findFactors`.'],
 requirements=['`push(int)` adds to the top. It must make the array bigger when it is full (here the stack starts with capacity 3).', '`pop()` removes and returns the top element.', '`findFactors(number, stack)` pushes the factors 2, 2, 2, 3, 5 in that order for 120.'],
 stdin='120\n',
 starter='''import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner input = new Scanner(System.in);
        System.out.print("Enter an integer: ");
        int number = input.nextInt();

        StackOfIntegers stack = new StackOfIntegers(3);
        findFactors(number, stack);

        System.out.println("The factors for " + number + " are: ");
        while (!stack.empty()) {
            System.out.print(stack.pop() + " ");
        }
        System.out.println();
    }

    // TODO: implement findFactors.
    public static void findFactors(int number, StackOfIntegers stack) {
    }
}

class StackOfIntegers {
    private int[] elements;
    private int size;
    public static final int CAPACITY = 16;

    public StackOfIntegers() { this(CAPACITY); }
    public StackOfIntegers(int newCapacity) { elements = new int[newCapacity]; }

    public int getSize() { return size; }
    public boolean empty() { return size == 0; }
    public int peek() { return elements[size - 1]; }

    // TODO: implement push (grow the array when it is full).
    public void push(int data) {
    }

    // TODO: implement pop.
    public int pop() {
        return 0;
    }
}
''',
 hint='In `push`, if `size >= elements.length`, create `new int[elements.length * 2]`, copy with `System.arraycopy`, then store `data` at `elements[size++]`. In `findFactors` divide by 2, 3, 4 ... while the number is above 1, pushing each divisor that divides it.',
 solution='''import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner input = new Scanner(System.in);
        System.out.print("Enter an integer: ");
        int number = input.nextInt();

        StackOfIntegers stack = new StackOfIntegers(3);
        findFactors(number, stack);

        System.out.println("The factors for " + number + " are: ");
        while (!stack.empty()) {
            System.out.print(stack.pop() + " ");
        }
        System.out.println();
    }

    public static void findFactors(int number, StackOfIntegers stack) {
        int factor = 2;
        while (number > 1) {
            if (number % factor == 0) {
                stack.push(factor);
                number /= factor;
            } else {
                factor++;
            }
        }
    }
}

class StackOfIntegers {
    private int[] elements;
    private int size;
    public static final int CAPACITY = 16;

    public StackOfIntegers() { this(CAPACITY); }
    public StackOfIntegers(int newCapacity) { elements = new int[newCapacity]; }

    public int getSize() { return size; }
    public boolean empty() { return size == 0; }
    public int peek() { return elements[size - 1]; }

    public void push(int data) {
        if (size >= elements.length) {
            int[] bigger = new int[elements.length * 2];
            System.arraycopy(elements, 0, bigger, 0, elements.length);
            elements = bigger;
        }
        elements[size++] = data;
    }

    public int pop() {
        return elements[--size];
    }
}
''')

task(id='course', chapter=10, kind='Programming exercise', title='The Course class',
 brief=['A `Course` has a name and a list of students. Implement it with an array that grows automatically.'],
 requirements=['Constructor `Course(String name)`. The student array starts with size 4.', '`addStudent(String student)`: when the array is full, create a larger array and copy the old contents into it.', '`dropStudent(String student)`: remove the student only if they are really in the list, otherwise ignore it. Keep the others in order.', '`getStudents()` returns the array, `getNumberOfStudents()` the count, `getCourseName()` the name.', '`clear()` removes all students.'],
 stdin='',
 starter='''public class Main {
    public static void main(String[] args) {
        Course course1 = new Course("Data Structures");
        Course course2 = new Course("Database Systems");

        String[] students = course1.getStudents();
        System.out.println("The default capacity for students in course1: " + students.length);

        course1.addStudent("Peter Jones");
        course1.addStudent("Brian Smith");
        course1.addStudent("Anne Kennedy");
        course1.addStudent("Susan Kennedy");
        course1.addStudent("John Kennedy");
        course1.addStudent("Kim Johnson");
        course2.addStudent("Peter Jones");
        course2.addStudent("Steve Smith");

        System.out.println("Number of students in course1: " + course1.getNumberOfStudents());
        students = course1.getStudents();
        for (int i = 0; i < course1.getNumberOfStudents(); i++)
            System.out.println(students[i]);

        System.out.println();
        System.out.println("Number of students in course2: " + course2.getNumberOfStudents());

        course1.dropStudent("Susan Kennedy");
        course1.dropStudent("Kim Johnson");
        course1.dropStudent("Nobody Here");
        System.out.println("Number of students in course1: " + course1.getNumberOfStudents());
        students = course1.getStudents();
        for (int i = 0; i < course1.getNumberOfStudents(); i++)
            System.out.println(students[i]);

        course1.clear();
        System.out.println("After clear: " + course1.getNumberOfStudents());
    }
}

// TODO: write the Course class here.
''',
 hint='Keep a `numberOfStudents` counter. When dropping, find the index, shift every later element one place left, set the last used slot to null and decrease the counter.',
 solution='''public class Main {
    public static void main(String[] args) {
        Course course1 = new Course("Data Structures");
        Course course2 = new Course("Database Systems");

        String[] students = course1.getStudents();
        System.out.println("The default capacity for students in course1: " + students.length);

        course1.addStudent("Peter Jones");
        course1.addStudent("Brian Smith");
        course1.addStudent("Anne Kennedy");
        course1.addStudent("Susan Kennedy");
        course1.addStudent("John Kennedy");
        course1.addStudent("Kim Johnson");
        course2.addStudent("Peter Jones");
        course2.addStudent("Steve Smith");

        System.out.println("Number of students in course1: " + course1.getNumberOfStudents());
        students = course1.getStudents();
        for (int i = 0; i < course1.getNumberOfStudents(); i++)
            System.out.println(students[i]);

        System.out.println();
        System.out.println("Number of students in course2: " + course2.getNumberOfStudents());

        course1.dropStudent("Susan Kennedy");
        course1.dropStudent("Kim Johnson");
        course1.dropStudent("Nobody Here");
        System.out.println("Number of students in course1: " + course1.getNumberOfStudents());
        students = course1.getStudents();
        for (int i = 0; i < course1.getNumberOfStudents(); i++)
            System.out.println(students[i]);

        course1.clear();
        System.out.println("After clear: " + course1.getNumberOfStudents());
    }
}

class Course {
    private String courseName;
    private String[] students = new String[4];
    private int numberOfStudents;

    public Course(String courseName) { this.courseName = courseName; }

    public void addStudent(String student) {
        if (numberOfStudents == students.length) {
            String[] bigger = new String[students.length * 2];
            System.arraycopy(students, 0, bigger, 0, students.length);
            students = bigger;
        }
        students[numberOfStudents++] = student;
    }

    public void dropStudent(String student) {
        for (int i = 0; i < numberOfStudents; i++) {
            if (students[i].equals(student)) {
                for (int j = i; j < numberOfStudents - 1; j++) students[j] = students[j + 1];
                students[--numberOfStudents] = null;
                return;
            }
        }
    }

    public String[] getStudents() { return students; }
    public int getNumberOfStudents() { return numberOfStudents; }
    public String getCourseName() { return courseName; }

    public void clear() {
        students = new String[4];
        numberOfStudents = 0;
    }
}
''')

task(id='queue', chapter=10, kind='Programming exercise', title='The Queue class',
 brief=['A queue gives elements back first-in first-out. Design a `Queue` class for ints.'],
 requirements=['An `int[] elements` field, a `size` field, and a constructor that makes capacity 8.', '`enqueue(int v)` adds to the end. When the array is full, double its size.', '`dequeue()` removes and returns the first element, then shifts every other element one place to the left.', '`empty()` and `getSize()`.'],
 stdin='',
 starter='''public class Main {
    public static void main(String[] args) {
        Queue queue = new Queue();
        for (int i = 1; i <= 20; i++)
            queue.enqueue(i);
        while (!queue.empty())
            System.out.print(queue.dequeue() + " ");
        System.out.println();
    }
}

// TODO: write the Queue class here.
''',
 hint='`dequeue` saves `elements[0]`, loops `for (int i = 1; i < size; i++) elements[i - 1] = elements[i];`, decreases `size` and returns the saved value.',
 solution='''public class Main {
    public static void main(String[] args) {
        Queue queue = new Queue();
        for (int i = 1; i <= 20; i++)
            queue.enqueue(i);
        while (!queue.empty())
            System.out.print(queue.dequeue() + " ");
        System.out.println();
    }
}

class Queue {
    private int[] elements = new int[8];
    private int size;

    public Queue() { }

    public void enqueue(int v) {
        if (size == elements.length) {
            int[] bigger = new int[elements.length * 2];
            System.arraycopy(elements, 0, bigger, 0, size);
            elements = bigger;
        }
        elements[size++] = v;
    }

    public int dequeue() {
        int first = elements[0];
        for (int i = 1; i < size; i++) elements[i - 1] = elements[i];
        size--;
        return first;
    }

    public boolean empty() { return size == 0; }
    public int getSize() { return size; }
}
''')

task(id='mystring', chapter=10, kind='Programming exercise', title='Your own String class (MyString)',
 brief=['Write `MyString` which stores a `char[]` and offers some of the methods of `String` without using the String methods themselves.'],
 requirements=['`MyString(char[] chars)` copies the array. `toChars()` returns a copy.', '`charAt(int)`, `length()`.', '`substring(int begin, int end)` (end is excluded) and `substring(int begin)`. Throw `IndexOutOfBoundsException` for bad indexes.', '`toLowerCase()` and `toUpperCase()` return new MyString objects (work on letters A-Z / a-z by character arithmetic).', 'Static `valueOf(int)` and `valueOf(boolean)`.'],
 stdin='Hello, Welcome to Java\n',
 starter='''import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner input = new Scanner(System.in);
        System.out.print("Enter a string: ");
        String ts = input.nextLine();
        MyString s = new MyString(ts.toCharArray());
        printMyString(s);
        System.out.println("There are " + s.length() + " characters");
        System.out.println("The last character is " + s.charAt(s.length() - 1));
        MyString subs = s.substring(7);
        System.out.print("The substring from the index of 7: ");
        printMyString(subs);
        System.out.print("The substring in the index range of (7, 14): ");
        printMyString(s.substring(7, 14));
        System.out.print("The uppercase one: ");
        printMyString(s.toUpperCase());
        System.out.print("The lowercase one: ");
        printMyString(s.toLowerCase());
        printMyString(MyString.valueOf(12345));
        printMyString(MyString.valueOf(true));
    }

    public static void printMyString(MyString s) {
        char[] chars = s.toChars();
        for (int i = 0; i < chars.length; i++) System.out.print(chars[i]);
        System.out.println();
    }
}

// TODO: write the MyString class here.
''',
 hint='Lower-case letter = upper-case letter + 32. For `substring` create `new char[end - begin]` and copy a character at a time.',
 solution='''import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner input = new Scanner(System.in);
        System.out.print("Enter a string: ");
        String ts = input.nextLine();
        MyString s = new MyString(ts.toCharArray());
        printMyString(s);
        System.out.println("There are " + s.length() + " characters");
        System.out.println("The last character is " + s.charAt(s.length() - 1));
        MyString subs = s.substring(7);
        System.out.print("The substring from the index of 7: ");
        printMyString(subs);
        System.out.print("The substring in the index range of (7, 14): ");
        printMyString(s.substring(7, 14));
        System.out.print("The uppercase one: ");
        printMyString(s.toUpperCase());
        System.out.print("The lowercase one: ");
        printMyString(s.toLowerCase());
        printMyString(MyString.valueOf(12345));
        printMyString(MyString.valueOf(true));
    }

    public static void printMyString(MyString s) {
        char[] chars = s.toChars();
        for (int i = 0; i < chars.length; i++) System.out.print(chars[i]);
        System.out.println();
    }
}

class MyString {
    private char[] chars;

    public MyString(char[] chars) {
        this.chars = new char[chars.length];
        for (int i = 0; i < chars.length; i++) this.chars[i] = chars[i];
    }

    public char[] toChars() {
        char[] result = new char[chars.length];
        for (int i = 0; i < chars.length; i++) result[i] = chars[i];
        return result;
    }

    public char charAt(int index) {
        if (index < 0 || index >= chars.length) throw new IndexOutOfBoundsException("Invalid index");
        return chars[index];
    }

    public int length() { return chars.length; }

    public MyString substring(int begin, int end) {
        if (begin < 0 || end > chars.length || begin > end) throw new IndexOutOfBoundsException("Invalid range");
        char[] result = new char[end - begin];
        for (int i = begin; i < end; i++) result[i - begin] = chars[i];
        return new MyString(result);
    }

    public MyString substring(int begin) { return substring(begin, chars.length); }

    public MyString toLowerCase() {
        char[] result = new char[chars.length];
        for (int i = 0; i < chars.length; i++)
            result[i] = (chars[i] >= 'A' && chars[i] <= 'Z') ? (char) (chars[i] + 32) : chars[i];
        return new MyString(result);
    }

    public MyString toUpperCase() {
        char[] result = new char[chars.length];
        for (int i = 0; i < chars.length; i++)
            result[i] = (chars[i] >= 'a' && chars[i] <= 'z') ? (char) (chars[i] - 32) : chars[i];
        return new MyString(result);
    }

    public static MyString valueOf(int i) { return new MyString(String.valueOf(i).toCharArray()); }
    public static MyString valueOf(boolean b) { return new MyString(String.valueOf(b).toCharArray()); }
}
''')

task(id='mysb', chapter=10, kind='Programming exercise', title='Your own StringBuilder (MyStringBuilder)',
 brief=['Provide your own implementation of some `StringBuilder` methods in a class named `MyStringBuilder`.'],
 requirements=['Constructors `MyStringBuilder(String s)` and `MyStringBuilder(char[] c)`.', '`append(MyStringBuilder s)` and `append(int i)` change the object and return it.', '`length()`, `charAt(int)`, `toString()`.', '`toLowerCase()`, `toUpperCase()`, `substring(int begin)` and `substring(int begin, int end)` return a NEW object and leave this one unchanged.', '`reverse()` changes this object and returns it (as in the sample, "s2 now" shows the reversed text).'],
 stdin='3.141\nhello\n',
 starter='''import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner input = new Scanner(System.in);
        System.out.print("Enter one string: ");
        String s = input.nextLine();
        MyStringBuilder s1 = new MyStringBuilder(s.toCharArray());
        System.out.print("Enter another string: ");
        s = input.nextLine();
        MyStringBuilder s2 = new MyStringBuilder(s);

        s1.append(5926);
        s2.append(new MyStringBuilder(" World"));

        System.out.println("\\nThe content in s1: " + s1.toString());
        System.out.println("There are " + s1.length() + " characters in s1.");
        System.out.println("The last character in s1 is " + s1.charAt(s1.length() - 1) + ".");
        System.out.println("The substring from the index of 1: " + s1.substring(1).toString());
        System.out.println("The substring in the index range of (0, 4): " + s1.substring(0, 4).toString());
        System.out.println("The content in s1 now: " + s1.toString());

        System.out.println("\\nThe content in s2: " + s2.toString());
        System.out.println("The lowercase copy of s2: " + s2.toLowerCase().toString());
        System.out.println("The content in s2 now: " + s2.toString());
        System.out.println("The uppercase copy of s2: " + s2.toUpperCase().toString());
        System.out.println("The content in s2 now: " + s2.toString());
        System.out.println("The reversal of s2: " + s2.reverse().toString());
        System.out.println("The content in s2 now: " + s2.toString());
    }
}

// TODO: write the MyStringBuilder class here.
''',
 hint='Keep a `char[] chars`. `append` makes a longer array and copies both parts. `toLowerCase` and `toUpperCase` must build a new `MyStringBuilder` instead of editing `chars`.',
 solution='''import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner input = new Scanner(System.in);
        System.out.print("Enter one string: ");
        String s = input.nextLine();
        MyStringBuilder s1 = new MyStringBuilder(s.toCharArray());
        System.out.print("Enter another string: ");
        s = input.nextLine();
        MyStringBuilder s2 = new MyStringBuilder(s);

        s1.append(5926);
        s2.append(new MyStringBuilder(" World"));

        System.out.println("\\nThe content in s1: " + s1.toString());
        System.out.println("There are " + s1.length() + " characters in s1.");
        System.out.println("The last character in s1 is " + s1.charAt(s1.length() - 1) + ".");
        System.out.println("The substring from the index of 1: " + s1.substring(1).toString());
        System.out.println("The substring in the index range of (0, 4): " + s1.substring(0, 4).toString());
        System.out.println("The content in s1 now: " + s1.toString());

        System.out.println("\\nThe content in s2: " + s2.toString());
        System.out.println("The lowercase copy of s2: " + s2.toLowerCase().toString());
        System.out.println("The content in s2 now: " + s2.toString());
        System.out.println("The uppercase copy of s2: " + s2.toUpperCase().toString());
        System.out.println("The content in s2 now: " + s2.toString());
        System.out.println("The reversal of s2: " + s2.reverse().toString());
        System.out.println("The content in s2 now: " + s2.toString());
    }
}

class MyStringBuilder {
    private char[] chars;

    public MyStringBuilder(char[] c) {
        chars = new char[c.length];
        for (int i = 0; i < c.length; i++) chars[i] = c[i];
    }

    public MyStringBuilder(String s) { this(s.toCharArray()); }

    public MyStringBuilder append(MyStringBuilder other) {
        char[] result = new char[chars.length + other.chars.length];
        for (int i = 0; i < chars.length; i++) result[i] = chars[i];
        for (int i = 0; i < other.chars.length; i++) result[chars.length + i] = other.chars[i];
        chars = result;
        return this;
    }

    public MyStringBuilder append(int i) { return append(new MyStringBuilder(String.valueOf(i))); }

    public int length() { return chars.length; }
    public char charAt(int index) { return chars[index]; }

    public MyStringBuilder toLowerCase() {
        char[] result = new char[chars.length];
        for (int i = 0; i < chars.length; i++)
            result[i] = (chars[i] >= 'A' && chars[i] <= 'Z') ? (char) (chars[i] + 32) : chars[i];
        return new MyStringBuilder(result);
    }

    public MyStringBuilder toUpperCase() {
        char[] result = new char[chars.length];
        for (int i = 0; i < chars.length; i++)
            result[i] = (chars[i] >= 'a' && chars[i] <= 'z') ? (char) (chars[i] - 32) : chars[i];
        return new MyStringBuilder(result);
    }

    public MyStringBuilder substring(int begin, int end) {
        char[] result = new char[end - begin];
        for (int i = begin; i < end; i++) result[i - begin] = chars[i];
        return new MyStringBuilder(result);
    }

    public MyStringBuilder substring(int begin) { return substring(begin, chars.length); }

    public MyStringBuilder reverse() {
        for (int i = 0, j = chars.length - 1; i < j; i++, j--) {
            char t = chars[i]; chars[i] = chars[j]; chars[j] = t;
        }
        return this;
    }

    public String toString() { return new String(chars); }
}
''')

task(id='people', chapter=11, kind='Fill in the blanks', title='Person, Student, Employee, Faculty and Staff',
 brief=['Design `Person` and two subclasses `Student` and `Employee`. Make `Faculty` and `Staff` subclasses of `Employee`.', 'A person has a name, address, phone number and email. A student has a class status (freshman, sophomore, junior, senior) as constants. An employee has an office, salary and date hired. A faculty member has office hours and a rank. A staff member has a title. Each `toString` shows the class name and the person\'s name.', 'The program is nearly finished. Replace each `/* blank N */` comment to make it work.'],
 requirements=['The `Person` constructor must store the name.', '`Student` and `Faculty` need the right `extends` clauses, and `Student` must call the parent constructor with `super(name)`.', 'Fix the return type and modifier of `Employee.toString()`.', 'Expected output: Person: Peter, Student: Susan, Employee: Eva, Faculty: Frank, Staff: Shane (one per line).'],
 stdin='',
 starter='''public class Main {
    public static void main(String[] args) {
        Person person = new Person("Peter");
        Student student = new Student("Susan");
        Employee employee = new Employee("Eva");
        Faculty faculty = new Faculty("Frank");
        Staff staff = new Staff("Shane");
        System.out.println(person);
        System.out.println(student);
        System.out.println(employee);
        System.out.println(faculty);
        System.out.println(staff);
    }
}

class Person {
    protected String name;
    protected String address;
    protected String phoneNumber;
    protected String email;

    public Person(String name) {
        /* blank 1 */ = name;
    }
    public String getName() { return name; }

    @Override
    public String toString() { return "Person: " + name; }
}

class Student /* blank 2 */ {
    public static int FRESHMAN = 1;
    public static int SOPHOMORE = 2;
    public static int JUNIOR = 3;
    public static int SENIOR = 4;
    protected int status;

    Student(String name) {
        /* blank 3 */(name);
    }

    @Override
    public String toString() { return "Student: " + getName(); }
}

class Employee extends Person {
    protected String office;
    protected int salary;
    protected java.util.Calendar dateHired;

    Employee(String name) { super(name); }

    @Override
    /* blank 4 */ toString() { return "Employee: " + getName(); }
}

class Faculty /* blank 5 */ {
    public static int LECTURER = 1;
    public static int ASSISTANT_PROFESSOR = 2;
    public static int ASSOCIATE_PROFESSOR = 3;
    public static int PROFESSOR = 4;
    protected String officeHours;
    protected int rank;

    Faculty(String name) { super(name); }

    @Override
    public String toString() { return "Faculty: " + name; }
}

class Staff extends Employee {
    protected String title;

    Staff(String name) { super(name); }

    @Override
    public String toString() { return "Staff: " + getName(); }
}
''',
 hint='Blank 1 needs `this.` because the parameter has the same name as the field. Blank 2: Student is a kind of Person. Blank 5: Faculty is a kind of Employee. Blank 4 overrides a public method.',
 solution='''public class Main {
    public static void main(String[] args) {
        Person person = new Person("Peter");
        Student student = new Student("Susan");
        Employee employee = new Employee("Eva");
        Faculty faculty = new Faculty("Frank");
        Staff staff = new Staff("Shane");
        System.out.println(person);
        System.out.println(student);
        System.out.println(employee);
        System.out.println(faculty);
        System.out.println(staff);
    }
}

class Person {
    protected String name;
    protected String address;
    protected String phoneNumber;
    protected String email;

    public Person(String name) {
        this.name = name;
    }
    public String getName() { return name; }

    @Override
    public String toString() { return "Person: " + name; }
}

class Student extends Person {
    public static int FRESHMAN = 1;
    public static int SOPHOMORE = 2;
    public static int JUNIOR = 3;
    public static int SENIOR = 4;
    protected int status;

    Student(String name) {
        super(name);
    }

    @Override
    public String toString() { return "Student: " + getName(); }
}

class Employee extends Person {
    protected String office;
    protected int salary;
    protected java.util.Calendar dateHired;

    Employee(String name) { super(name); }

    @Override
    public String toString() { return "Employee: " + getName(); }
}

class Faculty extends Employee {
    public static int LECTURER = 1;
    public static int ASSISTANT_PROFESSOR = 2;
    public static int ASSOCIATE_PROFESSOR = 3;
    public static int PROFESSOR = 4;
    protected String officeHours;
    protected int rank;

    Faculty(String name) { super(name); }

    @Override
    public String toString() { return "Faculty: " + name; }
}

class Staff extends Employee {
    protected String title;

    Staff(String name) { super(name); }

    @Override
    public String toString() { return "Staff: " + getName(); }
}
''')

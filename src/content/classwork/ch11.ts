import type { ClassQuestion } from './types';
type Q = [string, string | null, string[], number, string];
const TF = ['true', 'false'];
const EQ_OVERLOAD = `class Circle {
  double radius;
  public boolean equals(Circle circle) {
    return this.radius == circle.radius;
  }
}`;
const EQ_OVERRIDE = `class Circle {
  double radius;
  public boolean equals(Object circle) {
    return this.radius == ((Circle) circle).radius;
  }
}`;
const rows: Q[] = [
  ['Program 1 declares both variables as `Circle` and uses `equals(Circle)`. Program 2 uses `equals(Object)`. What do they display?', `// Program 1
Circle circle1 = new Circle();
Circle circle2 = new Circle();
System.out.println(circle1.equals(circle2));
${EQ_OVERLOAD}

// Program 2 (same main, Circle uses equals(Object))
${EQ_OVERRIDE}`, ['Program 1 displays false and Program 2 displays true', 'Program 1 displays false and Program 2 displays false', 'Program 1 displays true and Program 2 displays true', 'Program 1 displays true and Program 2 displays false'], 2, 'Both radii are 0. Program 1 calls the overload that fits Circle exactly; Program 2 overrides `equals(Object)`. Both give true.'],
  ['Now `circle1` is declared as `Object` in Program 1. What do they display?', `// Program 1
Object circle1 = new Circle();
Circle circle2 = new Circle();
System.out.println(circle1.equals(circle2));
${EQ_OVERLOAD}

// Program 2: same main, but Circle uses equals(Object)`, ['Program 1 displays false and Program 2 displays false', 'Program 1 displays true and Program 2 displays true', 'Program 1 displays false and Program 2 displays true', 'Program 1 displays true and Program 2 displays false'], 2, 'With an `Object` variable the compiler picks `Object.equals(Object)`, which compares references: false. `equals(Object)` in Program 2 really overrides it: true.'],
  ['Analyze the following code.', `// Program 1
Object a1 = new A();
Object a2 = new A();
System.out.println(a1.equals(a2));
class A { int x; public boolean equals(A a) { return this.x == a.x; } }

// Program 2
A a1 = new A();
A a2 = new A();
System.out.println(a1.equals(a2));
// same class A`, ['Program 1 displays true and Program 2 displays true', 'Program 1 displays false and Program 2 displays true', 'Program 1 displays false and Program 2 displays false', 'Program 1 displays true and Program 2 displays false'], 1, '`equals(A)` overloads rather than overrides. Through `Object` variables the Object version runs (false); with `A` variables the overload runs (true).'],
  ['Analyze the following code.', `public class Test {
  public static void main(String[] args) { new B(); }
}
class A {
  int i = 7;
  public A() {
    setI(20);
    System.out.println("i from A is " + i);
  }
  public void setI(int i) { this.i = 2 * i; }
}
class B extends A {
  public B() { }
  public void setI(int i) { this.i = 3 * i; }
}`, ['The constructor of class A is called and it displays "i from A is 60".', 'The constructor of class A is called and it displays "i from A is 40".', 'The constructor of class A is not called.', 'The constructor of class A is called and it displays "i from A is 7".'], 0, 'A\'s constructor calls `setI`, and polymorphism runs B\'s version: 3 * 20 = 60.'],
  ['If a data field is declared in the superclass, you may hide it by redeclaring it in the subclass.', null, TF, 0, 'Fields are hidden, not overridden.'],
  ['The size of ____ can grow and shrink at runtime.', null, ['an ArrayList', 'an array'], 0, 'An ArrayList resizes itself. An array has a fixed length.'],
  ['Inheritance means…', null, ['that a variable of supertype can refer to a subtype object', 'that a class can contain another class', 'that a class can extend another class', 'that data fields should be declared private'], 2, 'A subclass extends a superclass and inherits its members.'],
  ['Which is the correct header to override `equals` from Object?', null, ['public boolean equals(SomeType o)', 'public static boolean equals(Object o)', 'public boolean equals(Object o)', 'public void equals(Object o)'], 2, 'An override must keep the exact parameter type `Object` and return `boolean`.'],
  ['What is the output of the following code?', `public class Test {
  public static void main(String[] args) {
    new Person().printPerson();
    new Student().printPerson();
  }
}
class Student extends Person {
  public String getInfo() { return "Student"; }
}
class Person {
  public String getInfo() { return "Person"; }
  public void printPerson() { System.out.println(getInfo()); }
}`, ['Student Person', 'Person Person', 'Person Student', 'Student Student'], 2, '`printPerson` calls `getInfo()` on the real object, so Student prints "Student".'],
  ['Which statements are most accurate regarding these classes?', `class A { private int i; protected int j; }
class B extends A {
  private int k;
  protected int m;
  // some methods omitted
}`, ['In class B, an instance method can only access j, k, m.', 'In class B, an instance method can only access i, j, k, m.', 'In class B, an instance method can only access k, m.', 'In class B, an instance method can only access j, m.'], 0, '`i` is private to A, so B can use only j, k and m.'],
  ['Invoking ____ returns the number of elements in an ArrayList x.', null, ['x.getLength()', 'x.length()', 'x.getSize()', 'x.size()'], 3, '`size()` is the ArrayList method.'],
  ['The visibility of these modifiers increases in this order:', null, ['none, protected, private, public', 'none, private, protected, public', 'private, none, protected, public', 'private, protected, none, public'], 2, 'private < package (none) < protected < public.'],
  ['Which statement is false?', null, ['A public class can be accessed by a class from a different package.', 'A protected method can be accessed by a subclass in a different package.', 'A method with no visibility modifier can be accessed by a class in a different package.', 'A private method cannot be accessed by a class in a different package.'], 2, 'No modifier means package-private, so only the same package can see it.'],
  ['What is the output of the following code?', `ArrayList<java.util.Date> list = new ArrayList<java.util.Date>();
java.util.Date d = new java.util.Date();
list.add(d);
list.add(d);
System.out.println((list.get(0) == list.get(1)) + " " + (list.get(0)).equals(list.get(1)));`, ['false true', 'true true', 'true false', 'false false'], 1, 'The same object was added twice, so both `==` and `equals` are true.'],
  ['Analyze the following code:', `double[] array = {1, 2, 3};
ArrayList<Double> list = new ArrayList<>(Arrays.asList(array));
System.out.println(list);`, ['Compile error: an integer 1 is converted into Integer, but the element type is Double.', 'The code is correct and displays [1, 2, 3].', 'Compile error because asList(array) requires that the array elements are objects.', 'The code is correct and displays [1.0, 2.0, 3.0].'], 2, '`Arrays.asList` on a `double[]` makes a `List<double[]>`, not a `List<Double>`, so the constructor call does not compile.'],
  ['Invoking ____ returns the first element in an ArrayList x.', null, ['x.get()', 'x.get(0)', 'x.first()', 'x.get(1)'], 1, 'Indexes start at 0.'],
  ['Every class has a `toString()` method and an `equals()` method.', null, TF, 0, 'Both are inherited from Object.'],
  ['What is the printout?', `java.util.ArrayList<String> list = new java.util.ArrayList<String>();
list.add("New York");
java.util.ArrayList<String> list1 = list;
list.add("Atlanta");
list1.add("Dallas");
System.out.println(list1);`, ['[New York, Atlanta]', '[New York, Dallas]', '[New York, Atlanta, Dallas]', '[New York]'], 2, '`list1` and `list` point to the same ArrayList, so all three adds go into one list.'],
  ['Given two reference variables t1 and t2, if `t1.equals(t2)` is true, then `t1 == t2`…', null, ['is always true', 'is always false', 'may be true or false'], 2, 'Equal contents do not mean the same object.'],
  ['What is the output of the following code?', `Object o1 = new Object();
Object o2 = new Object();
System.out.print((o1 == o2) + " " + (o1.equals(o2)));`, ['false true', 'false false', 'true false', 'true true'], 1, 'Object.equals is the same as `==` here, and these are two objects.'],
  ['Analyze the following code:', `Double[] array = {1, 2, 3};
ArrayList<Double> list = new ArrayList<>(Arrays.asList(array));
System.out.println(list);`, ['The code is correct and displays [1, 2, 3].', 'The code is correct and displays [1.0, 2.0, 3.0].', 'Compile error: the int 1 cannot be boxed to a Double element.', 'Compile error because asList(array) requires objects.'], 2, 'An int literal boxes only to Integer, never to Double, so `{1, 2, 3}` does not compile. Use `{1.0, 2.0, 3.0}`.'],
  ['Show the output of the following code:', `String[] array = {"red", "green", "blue"};
ArrayList<String> list = new ArrayList<>(Arrays.asList(array));
list.add(0, "red");
System.out.println(list);`, ['[red, red, green, blue]', '[red, green, blue]', '[red, green, red, blue]', '[green, blue, red]'], 0, '`add(0, x)` inserts at the front and shifts the rest right.'],
  ['Analyze the following code:', `String s = new String("Welcome to Java");
Object o = s;
String d = (String) o;`, ['Casting o to String creates a new object.', 's, o, and d reference the same String object.', 'Casting o to String changes the contents of o.', 'Assigning s to o creates a new object.'], 1, 'Assignment and casting copy references, not objects.'],
  ['If a method is declared protected in the superclass, you may declare the method private in the subclass.', null, ['true', 'false'], 1, 'An override cannot reduce visibility.'],
  ['Analyze the following code:', `Integer[] c = {3, 5};
java.util.Collections.shuffle(c);
System.out.println(java.util.Arrays.toString(c));`, ['Compile error on `Collections.shuffle(c)`: c cannot be an array.', 'Compile error on `Integer[] c = {3, 5}`.', 'The code is correct and displays [5, 3].', 'The code is correct and displays [3, 5].'], 0, '`Collections.shuffle` needs a List, not an array.'],
  ['You can create an ArrayList using…', null, ['new ArrayList[]', 'ArrayList()', 'new ArrayList()', 'new ArrayList[100]'], 2, 'Use `new ArrayList<>()` (with or without the type argument).'],
  ['Suppose ArrayList x contains [Beijing, Singapore]. Which call makes it [Beijing, Chicago, Singapore]?', null, ['x.add("Chicago")', 'x.add(0, "Chicago")', 'x.add(2, "Chicago")', 'x.add(1, "Chicago")'], 3, 'Insert at index 1, between the two.'],
  ['What is the output of running class C?', `class A {
  public A() { System.out.println("The default constructor of A is invoked"); }
}
class B extends A {
  public B() { System.out.println("The default constructor of B is invoked"); }
}
public class C {
  public static void main(String[] args) { B b = new B(); }
}`, ['"The default constructor of B is invoked" then "The default constructor of A is invoked"', '"The default constructor of A is invoked" then "The default constructor of B is invoked"', 'Only "The default constructor of B is invoked"', 'Only "The default constructor of A is invoked"'], 1, 'The superclass constructor always runs first.'],
  ['Analyze the following code.', `// Program 1
class A { int x; public boolean equals(Object a) { return this.x == ((A) a).x; } }
Object a1 = new A(); Object a2 = new A();
System.out.println(a1.equals(a2));

// Program 2
class A { int x; public boolean equals(A a) { return this.x == a.x; } }
Object a1 = new A(); Object a2 = new A();
System.out.println(a1.equals(a2));`, ['Program 1 displays true and Program 2 displays false', 'Program 1 displays false and Program 2 displays true', 'Program 1 displays false and Program 2 displays false', 'Program 1 displays true and Program 2 displays true'], 0, 'Program 1 overrides (true). Program 2 only overloads, and `Object` variables call Object.equals (false).'],
  ['Polymorphism means…', null, ['that a class can extend another class', 'that data fields should be declared private', 'that a class can contain another class', 'that a variable of supertype can refer to a subtype object'], 3, 'The same call can run different code depending on the real object.'],
  ['Which methods override the `toString` method of Object?', null, ['public void toString(String s)', 'public String toString()', 'public static String toString()', 'public String toString(String s)'], 1, 'Same name, same (empty) parameter list, compatible return type.'],
  ['Class Square extends GeometricObject. Analyze:', `class Square extends GeometricObject {
  double length;
  Square(double length) {
    GeometricObject(length);
  }
}`, ['It compiles, but you cannot create an instance of Square.', 'It compiles but has a runtime error.', 'Compile error: you cannot call the superclass constructor like this.'], 2, 'Use `super(length);` as the first statement of the constructor.'],
  ['Which statement is most accurate about an object of class B?', `class A { private int i; protected int j; }
class B extends A { private int k; protected int m; }`, ['An object of B contains data fields j, k, m.', 'An object of B contains data fields j, m.', 'An object of B contains data fields k, m.', 'An object of B contains data fields i, j, k, m.'], 3, 'Private fields are still part of the object. They are just not accessible from B.'],
  ['If a method is declared private in the superclass, you may declare the method protected in the subclass.', null, ['true', 'false'], 0, 'A private method is not inherited, so the subclass method is a new method.'],
  ['In OOP, a reference variable can reference a subtype object. This is called…', null, ['inheritance', 'abstraction', 'encapsulation', 'polymorphism'], 3, 'This is polymorphism.'],
  ['Analyze the following code:', `public class Test {
  public static void main(String[] args) {
    B b = new B();
    b.m(5);
    System.out.println("i is " + b.i);
  }
}
class A {
  int i;
  public void m(int i) { this.i = i; }
}
class B extends A { }`, ['Compile error because b.m(5) cannot be invoked since m(int) is hidden in B.', 'Compile error because m is overridden with a different signature in B.', 'Runtime error on b.i because i is not accessible from B.', 'It compiles and prints "i is 5": B inherits m from A.'], 3, 'B inherits `m` and the field `i`, so the call works.'],
  ['Invoking ____ removes all elements in an ArrayList x.', null, ['x.clean()', 'x.clear()', 'x.remove()', 'x.delete()'], 1, '`clear()` empties the list.'],
  ['Suppose an ArrayList list contains {"red", "red", "green"}. What is the list after the following code?', `String element = "red";
for (int i = 0; i < list.size(); i++)
  if (list.get(i).equals(element)) {
    list.remove(element);
    i--;
  }`, ['{"green"}', '{"red", "green"}', '{"red", "red", "green"}', '{}'], 0, 'Each removal shifts items left, and `i--` re-checks the same position. Both "red" entries go.'],
  ['Analyze the following code:', `public class Test {
  public static void main(String[] args) { new B(); }
}
class A {
  int i = 7;
  public A() { System.out.println("i from A is " + i); }
  public void setI(int i) { this.i = 2 * i; }
}
class B extends A {
  public B() { setI(20); }
  public void setI(int i) { this.i = 3 * i; }
}`, ['The constructor of class A is not called.', 'A\'s constructor is called and displays "i from A is 60".', 'A\'s constructor is called and displays "i from A is 40".', 'A\'s constructor is called and displays "i from A is 7".'], 3, 'A\'s constructor finishes first and prints 7. `setI(20)` in B\'s constructor comes after it.'],
  ['Given `class C1 {} class C2 extends C1 {} class C3 extends C1 {}`, `C2 c2 = new C2(); C3 c3 = new C3();`. Analyze `c2 = (C2)((C1)c3);`', null, ['c3 is cast into c2 successfully.', 'Runtime error: Java cannot perform multiple casting in nested form.', 'The statement is correct.', 'Runtime error: you cannot cast objects from sibling classes.'], 3, 'The cast compiles, but at runtime a C3 object is not a C2, so a ClassCastException is thrown.'],
];

// Questions whose text was split by a page break in the scan; wording rebuilt from the visible parts.
rows.splice(8, 0, ["The getValue() method is overridden in two ways. Which one is correct?", "// I\nclass B { public String getValue() { return \"Any object\"; } }\nclass A extends B { public Object getValue() { return \"A string\"; } }\n\n// II\nclass B { public Object getValue() { return \"Any object\"; } }\nclass A extends B { public String getValue() { return \"A string\"; } }\n\n// both use: A a = new A(); System.out.println(a.getValue());", ["II", "I", "Both I and II", "Neither I nor II"], 0, "An override may return a narrower type (String instead of Object) but not a wider one. (The scan cut off part of this question, so its wording was rebuilt from what was visible.)"]);
rows.splice(22, 0, ["What is the output of the following code?", "public class Test {\n  public static void main(String[] args) {\n    new Person().printPerson();\n    new Student().printPerson();\n  }\n}\nclass Student extends Person {\n  private String getInfo() { return \"Student\"; }\n}\nclass Person {\n  private String getInfo() { return \"Person\"; }\n  public void printPerson() { System.out.println(getInfo()); }\n}", ["Person Person", "Person Student", "Student Person", "Student Student"], 0, "Private methods are not inherited, so they cannot be overridden. `printPerson` always calls Person's own `getInfo`. (The scan cut off part of this question, so its wording was rebuilt from what was visible.)"]);

// Questions whose text was split by a page break in the scan; wording rebuilt from the visible parts.
rows.push(["A variable in a class should be accessible to its subclasses (and its own package) but not to other classes. Which modifier achieves this?", null, ["The variable should be marked protected.", "The variable should have no special access modifier.", "The variable should be marked public.", "The variable should be marked private and an accessor method provided."], 0, "`protected` allows subclasses and the same package. (The scan cut off part of this question, so its wording was rebuilt from what was visible.)"]);
export const ch11: ClassQuestion[] = rows.map(([q, code, options, answer, explanation], i) => ({ id: `c11-q${i + 1}`, question: q, ...(code ? { code } : {}), options, answer, explanation }));

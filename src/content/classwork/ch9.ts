import type { ClassQuestion } from './types';
type Q = [string, string | null, string[], number, string];
const TF = ['True', 'False'];
const rows: Q[] = [
  ['A method called straight from `main` (a static method) with no object: `xMethod();` must be…', null, ['a static method', 'an instance method', 'a static method or an instance method'], 0, 'A static method can call only static methods directly. An instance method needs an object.'],
  ['What is the printout of the third `println` statement in `main`?', `public class Foo {
  int i;
  static int s;
  public static void main(String[] args) {
    Foo f1 = new Foo();
    System.out.println("f1.i is " + f1.i + " f1.s is " + f1.s);
    Foo f2 = new Foo();
    System.out.println("f2.i is " + f2.i + " f2.s is " + f2.s);
    Foo f3 = new Foo();
    System.out.println("f3.i is " + f3.i + " f3.s is " + f3.s);
  }
  public Foo() {
    i++;
    s++;
  }
}`, ['f3.i is 1 f3.s is 1', 'f3.i is 3 f3.s is 1', 'f3.i is 1 f3.s is 3', 'f3.i is 3 f3.s is 3'], 2, '`i` belongs to each object, so every new object starts at 0 and becomes 1. `s` is static and shared, so it counts all three constructions.'],
  ['An instance data field `f` can be referenced as `this.f` in an instance method of the same class.', null, TF, 0, '`this` is the current object, available in every instance method.'],
  ['You can declare variables of the same name in a method even though they are in the same block.', null, TF, 1, 'Two local variables with the same name in one scope is a compile error.'],
  ['Which signature is right for an accessor of a boolean property `finished`?', null, ['public boolean isFinished()', 'public void isFinished()', 'public boolean getFinished()', 'public void getFinished()'], 0, 'By convention a boolean getter is named `isX` and returns the boolean.'],
  ['You can declare two variables with the same name in…', null, ['a method: one as a formal parameter and the other as a local variable', 'two nested blocks in a method', 'different methods in a class', 'a block'], 2, 'Each method has its own scope, so the same name can be reused in different methods.'],
  ['You can access a class variable with `objectName.classVariable` or `ClassName.classVariable`.', null, TF, 0, 'Both work; `ClassName.classVariable` is the clearer style because the variable belongs to the class.'],
  ['You can declare variables of the same name in a method if they are in non-nesting blocks.', null, TF, 0, 'Each block has its own scope; once a block ends its variables are gone.'],
  ['A method that is associated with an individual object is called…', null, ['an object method', 'an instance method', 'a static method', 'a class method'], 1, 'Instance methods run on a particular object.'],
  ['Java uses ____ to reference the current object.', null, ['this', 'null', 'thisObject'], 0, '`this` always refers to the object the method was called on.'],
  ['To prevent a class from being instantiated from outside…', null, ['use the static modifier on the constructor.', "don't use any modifiers on the constructor.", 'use the public modifier on the constructor.', 'use the private modifier on the constructor.'], 3, 'A private constructor can only be called from inside the class, so other classes cannot create objects.'],
  ['Analyze the code and choose the best answer.', `public class Foo {
  private int x;
  public static void main(String[] args) {
    Foo foo = new Foo();
    System.out.println(foo.x);
  }
}`, ['Since x is private, it cannot be accessed from an object foo.', 'You cannot create a self-referenced object; foo is created inside the class Foo.', 'Since x is an instance variable, it cannot be used directly in main. It can be accessed through an object such as foo.', 'Since x is defined in Foo, it can be used by any method without an object.'], 2, 'Private members are visible inside the class, including static `main`, but an instance field needs an object (`foo.x`).'],
  ['An instance data field `f` can be referenced using `this.f` in a static method of the same class.', null, ['False', 'True'], 0, 'A static method has no current object, so there is no `this`.'],
  ['Given `Circle[] x = new Circle[10];` which statement is most accurate?', null, ['x contains a reference to an array and each element can hold a reference to a Circle object.', 'x contains an array of ten objects of the Circle type.', 'x contains a reference to an array and each element can hold a Circle object.', 'x contains an array of ten int values.'], 0, 'An array of objects holds references (initially null), not the objects themselves.'],
  ['You can declare a local variable in a method that has the same name as an instance variable.', null, ['false', 'true'], 1, 'The local variable hides the field inside the method; use `this.name` to reach the field.'],
  ['Variables that are shared by every instance of a class are…', null, ['class variables', 'instance variables', 'private variables', 'public variables'], 0, 'A class (static) variable has one copy shared by all objects.'],
  ['What happens with this code?', `public class Test {
  public static void main(String[] args) {
    NClass nc = new NClass();
  }
}
class NClass {
  int t;
  private NClass() { }
}`, ['It does not compile because the parameter list of main is wrong.', 'It has a compile error because NClass has a private constructor.', 'It compiles and runs fine.', 'It compiles but has a runtime error because t has no initial value.'], 1, 'Test is a different class, so it cannot call the private constructor of NClass.'],
  ['Which statement is FALSE about an immutable object?', null, ['All properties of an immutable object must be private.', 'An object-type property in an immutable object must also be immutable.', 'All properties of an immutable object must be of primitive types.', 'An immutable object contains no mutator methods.'], 2, 'Properties may be objects (like a String) as long as those objects are immutable too.'],
  ['____ can be accessed from any static method in the class.', null, ['An instance variable', 'A local variable', 'A static variable'], 2, 'Static methods can use static members directly.'],
  ['A static method in a class can access the instance variables of the same class directly.', null, TF, 1, 'Instance variables need an object, and a static method has none unless you create or receive one.'],
  ['The default values for a data field of boolean type, numeric type and object type are, respectively…', null, ['true, 1, Null', 'true, 1, null', 'true, 0, null', 'false, 0, null'], 3, 'Fields default to `false`, `0` and `null`.'],
  ['Java assigns a default value to a data field of a class if it is not initialized.', null, ['false', 'true'], 1, 'Fields get default values. Local variables do not.'],
  ['The internal state of an immutable class cannot be changed. String is an immutable class.', null, ['true', 'false'], 0, 'Methods like `toUpperCase()` return a new String and leave the original unchanged.'],
  ['You cannot use the private modifier on (top-level) classes.', null, ['false', 'true'], 1, 'A top-level class can only be public or package-private.'],
  ['What is the value of `myCount.count` displayed?', `public class Test {
  public static void main(String[] args) {
    Count myCount = new Count();
    int times = 0;
    for (int i = 0; i < 100; i++)
      increment(myCount, times);
    System.out.println("myCount.count = " + myCount.count);
    System.out.println("times = " + times);
  }
  public static void increment(Count c, int times) {
    c.count++;
    times++;
  }
}
class Count {
  int count;
  Count(int c) { count = c; }
  Count() { count = 1; }
}`, ['99', '98', '100', '101'], 3, 'The object starts at 1 and the method changes the object 100 times (the reference is shared), so 101.'],
  ['What is the value of `times` displayed by the same program?', `// same program as the previous question
increment(myCount, times); // called 100 times`, ['0', '99', '100', '101'], 0, '`times` is a primitive passed by value. Only the copy inside `increment` changes, so `times` stays 0.'],
  ['An immutable class cannot have…', null, ['private data fields', 'public data fields', 'no-arg constructors', 'static data fields'], 1, 'Public fields could be changed from outside.'],
  ['You can always use the default constructor even though non-default constructors are defined in the class.', null, TF, 1, 'The default constructor exists only if you write no constructors at all.'],
  ['The default constructor has no arguments.', null, ['false', 'true'], 1, 'Yes, it takes no parameters.'],
  ['Java assigns a default value to a local variable in a method if it is not initialized.', null, TF, 1, 'Local variables must be assigned before use, otherwise the code does not compile.'],
  ['You cannot use modifiers on local variables inside a method except `final`.', null, TF, 0, 'No `public`, `private` or `static` on locals; `final` is allowed.'],
  ['The default value for a data field of boolean type is `true`.', null, ['false', 'true'], 0, 'It is `false`.'],
  ['Array variables are reference variables.', null, ['false', 'true'], 1, 'The variable holds a reference to the array object.'],
  ['When invoking a method with an object argument, ____ is passed.', null, ['the reference of the object', 'a copy of the object', 'the contents of the object', 'the object is copied, then the reference of the copy'], 0, 'Java passes the reference by value, so the method can change the same object.'],
  ['`xMethod()` is invoked inside a constructor of the same class (`public MyClass() { xMethod(); }`). `xMethod()` can be…', null, ['an instance method', 'a static method or an instance method', 'a static method'], 1, 'A constructor runs on an object, so it can call both kinds.'],
  ['A static data field can be accessed from any method in the same class.', null, ['True', 'False'], 0, 'Both static and instance methods can use static fields.'],
  ['Suppose you declare `Date d;`. `d` is now called…', null, ['an object value', 'a variable that holds an integer value', 'an object', 'a reference variable for an object'], 3, '`d` is a reference variable; it points to an object only after `new`.'],
  ['What is the output?', `import java.util.Date;
public class Test {
  public static void main(String[] args) {
    Date date = new Date(1234567);
    m1(date);
    System.out.print(date.getTime() + " ");
    m2(date);
    System.out.println(date.getTime());
  }
  public static void m1(Date date) { date = new Date(7654321); }
  public static void m2(Date date) { date.setTime(7654321); }
}`, ['7654321 7654321', '1234567 7654321', '1234567 1234567', '7654321 1234567'], 1, '`m1` only re-points its own copy of the reference. `m2` changes the real object.'],
];

// Questions whose text was split by a page break in the scan; wording rebuilt from the visible parts.
rows.splice(7, 0, ["The ____ is the object member access operator.", null, [".", "()", "*", "%"], 0, "The dot operator reaches a member of an object, as in `obj.field` or `obj.method()`. (The scan cut off part of this question, so its wording was rebuilt from what was visible.)"]);
rows.splice(9, 0, ["Which of the following can be placed in the blank line in the following code?", "public class Test {\n  private int id;\n  public void m1() {\n    ____.id = 45;\n  }\n}", ["Test", "this"], 1, "`this` is the current object. `Test.id` would treat the instance field as if it were static. (The scan cut off part of this question, so its wording was rebuilt from what was visible.)"]);
rows.splice(15, 0, ["Analyze the following code:", "public class Test {\n  private int t;\n  public static void main(String[] args) {\n    System.out.println(t);\n  }\n}", ["The variable t is not initialized and therefore causes errors.", "t is non-static and it cannot be referenced in a static context in the main method.", "The variable x is not initialized and therefore causes errors.", "The variable t is private and therefore cannot be accessed in the main method."], 1, "`main` is static, so it cannot use the instance field `t` without an object. (The scan cut off part of this question, so its wording was rebuilt from what was visible.)"]);
rows.splice(23, 0, ["Which of the following is invoked when you create an object with the `new` operator?", null, ["A method with a return type", "A constructor", "A method with the void return type", "The main method"], 1, "`new` calls a constructor, which has no return type. (The scan cut off part of this question, so its wording was rebuilt from what was visible.)"]);
rows.splice(27, 0, ["Analyze the following code:", "class Test {\n  private double i;\n\n  public Test(double i) {\n    this.t();\n    this.i = i;\n  }\n\n  public Test() {\n    this(1);\n    System.out.println(\"Default constructor\");\n  }\n\n  public void t() {\n  }\n}", ["this.t() may be replaced by t().", "this.i may be replaced by i.", "this(1) must be replaced by this(1.0)."], 0, "Calling an instance method with or without `this.` is the same. `this.i = i` cannot become `i = i` (that would assign the parameter to itself), and `this(1)` widens the int automatically. (The scan cut off part of this question, so its wording was rebuilt from what was visible.)"]);
export const ch9: ClassQuestion[] = rows.map(([q, code, options, answer, explanation], i) => ({ id: `c9-q${i + 1}`, question: q, ...(code ? { code } : {}), options, answer, explanation }));

import type { ClassQuestion } from './types';
type Q = [string, string | null, string[], number, string];
const TF = ['true', 'false'];
const rows: Q[] = [
  ['An aggregation relationship is usually represented as ____ in ____.', null, ['a method / the aggregating class', 'a data field / the aggregated class', 'a data field / the aggregating class', 'a method / the aggregated class'], 2, 'The aggregating (owning) class keeps a data field that refers to the aggregated object.'],
  ['What is the output of `Integer.parseInt("10", 2)`?', null, ['10', '2', '1', 'Invalid statement'], 1, 'The string "10" read in base 2 is the number 2.'],
  ['To create an instance of BigDecimal for 454.45, use…', null, ['BigInteger(454.45);', 'new BigDecimal("454.45");', 'BigInteger("454.45");', 'new BigInteger(454.45);'], 1, 'BigDecimal takes the number as a String to avoid floating-point error.'],
  ['What is the output of the following code?', `public class Test {
  public static void main(String[] args) {
    java.math.BigInteger x = new java.math.BigInteger("3");
    java.math.BigInteger y = new java.math.BigInteger("7");
    x.add(y);
    System.out.println(x);
  }
}`, ['4', '10', '3'], 2, 'BigInteger is immutable. `x.add(y)` returns a new value which is thrown away, so x is still 3.'],
  ['To add BigInteger b1 to b2, you write…', null, ['b1 = b2.add(b1);', 'b2 = b1.add(b2);', 'b1.add(b2);', 'b2.add(b1);'], 1, 'Both A and B give the sum; the statement that stores the result is needed. Here `b2 = b1.add(b2)` is the listed answer.'],
  ['In JDK 1.5 you may assign a primitive value directly to a wrapper object. This is called…', null, ['auto casting', 'auto unboxing', 'auto conversion', 'auto boxing'], 3, 'Primitive to wrapper is boxing. Wrapper to primitive is unboxing.'],
  ['Two strings with the same contents are ALWAYS allocated to the same object.', null, ['false', 'true'], 0, '`new String("a")` twice creates two objects. Only literals are shared.'],
  ['Assume s is "ABCABC". The method ____ returns a new string "aBCaBC".', null, ["s.replace('a', 'A')", 's.toLowerCase(s)', 's.toLowerCase()', "s.replace('A', 'a')"], 3, "`replace('A','a')` swaps every 'A' for 'a' and leaves B and C alone."],
  ['Which of the following statements converts a double value d into a string s?', null, ['s = new Double(d).stringOf();', 's = String.stringOf(d);', 's = (Double.valueOf(s)).toString();', 's = (new Double(d)).toString();'], 3, 'Wrap d in a Double and call `toString()` (or use `String.valueOf(d)`).'],
  ['Which is the correct statement to return a string from an array `a` of characters?', null, ['convertToString(a)', 'new String(a)', 'toString(a)', 'String.toString(a)'], 1, 'The String constructor accepts a char array.'],
  ['Assume s is "ABCABC". The method ____ returns an array of characters.', null, ['String.toChars()', 'toChars(s)', 's.toCharArray()', 'String.toCharArray()'], 2, '`toCharArray()` is an instance method of String.'],
  ['The `replace` method of String replaces a character in the string, so it changes the content of the string.', null, TF, 1, 'Strings are immutable: `replace` returns a new string.'],
  ['What is displayed by the following code?', `System.out.print("Hi, ABC, good".matches("ABC") + " ");
System.out.println("Hi, ABC, good".matches(".*ABC.*"));`, ['false true', 'false false', 'true true', 'true false'], 0, '`matches` must match the whole string. "ABC" alone does not; ".*ABC.*" does.'],
  ['What is the output of the following code?', `public class Test {
  public static void main(String[] args) {
    String s1 = new String("Welcome to Java!");
    String s2 = new String("Welcome to Java!");
    if (s1.equals(s2))
      System.out.println("s1 and s2 have the same contents");
    else
      System.out.println("s1 and s2 have different contents");
  }
}`, ['s1 and s2 have different contents', 's1 and s2 have the same contents'], 1, '`equals` compares the characters.'],
  ['What is the output of the following code?', `String s1 = new String("Welcome to Java!");
String s2 = new String("Welcome to Java!");
if (s1 == s2)
  System.out.println("s1 and s2 reference to the same String object");
else
  System.out.println("s1 and s2 reference to different String objects");`, ['s1 and s2 reference to different String objects', 's1 and s2 reference to the same String object'], 0, '`==` compares references, and `new` made two objects.'],
  ['What is the output of the following code?', `String s1 = new String("Welcome to Java!");
String s2 = s1.toUpperCase();
if (s1 == s2)
  System.out.println("s1 and s2 reference to the same String object");
else if (s1.equals(s2))
  System.out.println("s1 and s2 have the same contents");
else
  System.out.println("s1 and s2 have different contents");`, ['s1 and s2 have the same contents', 's1 and s2 have different contents', 's1 and s2 reference to the same String object'], 1, 'The upper-case copy has different letters, so the contents differ.'],
  ['You cannot append a string to a string buffer if the resulting string exceeds the capacity.', null, ['false', 'true'], 0, 'A StringBuilder or StringBuffer grows automatically.'],
  ['To get a string from a StringBuffer you use the `toString` method.', null, ['false', 'true'], 1, '`toString()` returns the contents as a String.'],
  ['Assume StringBuilder strBuf is "ABCDEFG". After invoking ____, strBuf contains "ABCRRRRDEFG".', null, ['strBuf.insert(3, "RRRR")', 'strBuf.insert(4, "RRRR")', 'strBuf.insert(1, "RRRR")', 'strBuf.insert(2, "RRRR")'], 0, 'Insert at index 3, after "ABC".'],
  ['Which expression returns the last character of a StringBuilder named strBuf?', null, ['StringBuilder.charAt(strBuf.length() - 1)', 'strBuf.charAt(strBuf.capacity() - 1)', 'StringBuilder.charAt(strBuf.capacity() - 1)', 'strBuf.charAt(strBuf.length() - 1)'], 3, 'Use the length, not the capacity, and call the method on the object.'],
  ['The following program displays…', `public class Test {
  public static void main(String[] args) {
    String s = "Java";
    StringBuilder buffer = new StringBuilder(s);
    change(buffer);
    System.out.println(buffer);
  }
  private static void change(StringBuilder buffer) {
    buffer.append(" and HTML");
  }
}`, ['Java and HTML', 'nothing is displayed', 'Java', 'and HTML'], 0, 'The method receives the same StringBuilder object and changes it.'],
  ['The following program displays…', `public class Test {
  public static void main(String[] args) {
    String s = "Java";
    change(s);
    System.out.println(s);
  }
  private static void change(String s) {
    s = s + " and HTML";
  }
}`, ['Java', 'Java and HTML', 'and HTML', 'nothing is displayed'], 0, 'The method changes only its own copy of the reference. The original String is untouched.'],
  ['Analyze the following code.', `StringBuilder strBuf = new StringBuilder(4);
strBuf.append("ABCDE");
System.out.println("What's strBuf.charAt(5)? " + strBuf.charAt(5));`, ['Compile error because you cannot give an initial capacity.', 'Runtime error because the length is 5, so index 5 is out of range.', 'Runtime error because the capacity is 4 and five characters were appended.', 'It compiles and runs fine.'], 1, 'The buffer grew to hold five characters (indexes 0 to 4), so index 5 throws StringIndexOutOfBoundsException.'],
  ['If your string does not require any changes, you should use String rather than StringBuffer to improve performance.', null, ['true', 'false'], 0, 'String is simpler and cheaper when no editing is needed.'],
];

// Questions whose text was split by a page break in the scan; wording rebuilt from the visible parts.
rows.splice(1, 0, ["____ is attached to the class of the composing class to denote the aggregation relationship with the composed object.", null, ["A solid oval", "An empty oval", "An empty diamond", "A solid diamond"], 2, "In UML an empty (hollow) diamond marks aggregation; a solid diamond marks composition. Your sheet showed no answer key for this one, so this follows the UML convention. (The scan cut off part of this question, so its wording was rebuilt from what was visible.)"]);
rows.splice(8, 0, ["Which of the following is the best statement for creating a string?", null, ["String s; s = new String(\"Welcome to Java\");", "String s; s = \"Welcome to Java\";", "String s = new String(\"Welcome to Java\");", "String s = \"Welcome to Java\";"], 3, "All four make a string, but a literal declared and assigned in one line is shortest and lets Java share the string. Your sheet showed no answer key. (The scan cut off part of this question, so its wording was rebuilt from what was visible.)"]);
rows.splice(15, 0, ["What is displayed by the following code?", "String[] tokens = \"A,B;C;D\".split(\"[,;]\");\nfor (int i = 0; i < tokens.length; i++)\n  System.out.print(tokens[i] + \" \");", ["A B C D", "A,B;C;D", "A B C;D", "A B;C;D"], 0, "The pattern `[,;]` splits at every comma or semicolon, giving A, B, C and D. (The scan cut off part of this question, so its wording was rebuilt from what was visible.)"]);
export const ch10: ClassQuestion[] = rows.map(([q, code, options, answer, explanation], i) => ({ id: `c10-q${i + 1}`, question: q, ...(code ? { code } : {}), options, answer, explanation }));

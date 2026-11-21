T = []
def task(**k): T.append(k)

task(id='tv', chapter=9, kind='Programming exercise', title='The TV class',
 brief=['Each TV is an object with states (current channel, current volume level, power on or off) and behaviours (change channels, adjust volume, turn on or off). Model a TV with a class.'],
 requirements=['Fields: `channel` (int), `volumeLevel` (int), `on` (boolean). The constructor `TV()` makes a TV that is off, on channel 1 with volume level 3.',
  'Channel limits are 1 to 120. Volume limits are 0 to 7.',
  'While the TV is off nothing can be changed. `setChannel` and `setVolume` work only when the TV is on and the new value is inside the limits.',
  '`channelUp()` at 120 wraps round to 1, and `channelDown()` at 1 wraps round to 120.',
  '`volumeUp()` at 7 stays at 7, and `volumeDown()` at 0 stays at 0.',
  'Methods: `turnOn`, `turnOff`, `setChannel`, `setVolume`, `channelUp`, `channelDown`, `volumeUp`, `volumeDown`.'],
 stdin='',
 starter='''public class Main {
    public static void main(String[] args) {
        TV tv1 = new TV();
        System.out.println("tv1's channel is " + tv1.channel);
        System.out.println("tv1's volume level is " + tv1.volumeLevel);
        System.out.println("tv1 is " + (tv1.on ? "on" : "off"));
        tv1.setChannel(120);
        tv1.channelUp();
        System.out.println("tv1's channel is " + tv1.channel);   // TV is off: unchanged

        tv1.turnOn();
        tv1.setChannel(120);
        System.out.println("tv1's channel is " + tv1.channel);
        tv1.setChannel(130);
        System.out.println("tv1's channel is " + tv1.channel);   // out of range: unchanged
        tv1.channelUp();
        System.out.println("tv1's channel is " + tv1.channel);   // wraps to 1
        tv1.channelDown();
        System.out.println("tv1's channel is " + tv1.channel);   // wraps to 120

        tv1.setVolume(6);
        tv1.volumeUp();
        tv1.volumeUp();
        System.out.println("tv1's volume level is " + tv1.volumeLevel);  // stays at 7
        tv1.setVolume(1);
        tv1.volumeDown();
        tv1.volumeDown();
        System.out.println("tv1's volume level is " + tv1.volumeLevel);  // stays at 0
    }
}

// TODO: write the TV class here.
''',
 hint='In every method that changes something, start with `if (!on) return;`. For the wrap-around use `if (channel == 120) channel = 1; else channel++;`.',
 solution='''public class Main {
    public static void main(String[] args) {
        TV tv1 = new TV();
        System.out.println("tv1's channel is " + tv1.channel);
        System.out.println("tv1's volume level is " + tv1.volumeLevel);
        System.out.println("tv1 is " + (tv1.on ? "on" : "off"));
        tv1.setChannel(120);
        tv1.channelUp();
        System.out.println("tv1's channel is " + tv1.channel);

        tv1.turnOn();
        tv1.setChannel(120);
        System.out.println("tv1's channel is " + tv1.channel);
        tv1.setChannel(130);
        System.out.println("tv1's channel is " + tv1.channel);
        tv1.channelUp();
        System.out.println("tv1's channel is " + tv1.channel);
        tv1.channelDown();
        System.out.println("tv1's channel is " + tv1.channel);

        tv1.setVolume(6);
        tv1.volumeUp();
        tv1.volumeUp();
        System.out.println("tv1's volume level is " + tv1.volumeLevel);
        tv1.setVolume(1);
        tv1.volumeDown();
        tv1.volumeDown();
        System.out.println("tv1's volume level is " + tv1.volumeLevel);
    }
}

class TV {
    int channel = 1;
    int volumeLevel = 3;
    boolean on = false;

    public TV() { }

    public void turnOn() { on = true; }
    public void turnOff() { on = false; }

    public void setChannel(int newChannel) {
        if (on && newChannel >= 1 && newChannel <= 120) channel = newChannel;
    }
    public void setVolume(int newVolumeLevel) {
        if (on && newVolumeLevel >= 0 && newVolumeLevel <= 7) volumeLevel = newVolumeLevel;
    }
    public void channelUp() {
        if (!on) return;
        if (channel == 120) channel = 1; else channel++;
    }
    public void channelDown() {
        if (!on) return;
        if (channel == 1) channel = 120; else channel--;
    }
    public void volumeUp() {
        if (on && volumeLevel < 7) volumeLevel++;
    }
    public void volumeDown() {
        if (on && volumeLevel > 0) volumeLevel--;
    }
}
''')

task(id='linear', chapter=9, kind='Programming exercise', title='Linear equations (2 x 2)',
 brief=['Design a class `LinearEquation` for a 2 x 2 system: `ax + by = e` and `cx + dy = f`. The solution is `x = (ed - bf) / (ad - bc)` and `y = (af - ec) / (ad - bc)`.'],
 requirements=['Private fields `a, b, c, d, e, f` and a constructor taking all six.', 'Six getters: `getA()` to `getF()`.', '`isSolvable()` returns true if `ad - bc` is not 0.', '`getX()` and `getY()` return the solution.', 'The test program reads the six numbers and prints "The equation has no solution" when `ad - bc` is 0.'],
 stdin='9.0 4.0 3.0 -5.0 -6.0 -21.0\n',
 starter='''import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner input = new Scanner(System.in);
        System.out.print("Enter a, b, c, d, e, f: ");
        double a = input.nextDouble(), b = input.nextDouble(), c = input.nextDouble();
        double d = input.nextDouble(), e = input.nextDouble(), f = input.nextDouble();
        LinearEquation equation = new LinearEquation(a, b, c, d, e, f);
        System.out.println(equation.getA() + "*x" + (equation.getB() >= 0 ? "+" : "") + equation.getB() + "*y = " + equation.getE());
        System.out.println(equation.getC() + "*x" + (equation.getD() >= 0 ? "+" : "") + equation.getD() + "*y = " + equation.getF());
        if (equation.isSolvable()) {
            System.out.println("x is " + equation.getX() + " and y is " + equation.getY());
        } else {
            System.out.println("The equation has no solution");
        }
    }
}

// TODO: write the LinearEquation class here.
''',
 hint='Compute `a * d - b * c` once in `isSolvable()`. `getX()` is `(e * d - b * f) / (a * d - b * c)`.',
 solution='''import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner input = new Scanner(System.in);
        System.out.print("Enter a, b, c, d, e, f: ");
        double a = input.nextDouble(), b = input.nextDouble(), c = input.nextDouble();
        double d = input.nextDouble(), e = input.nextDouble(), f = input.nextDouble();
        LinearEquation equation = new LinearEquation(a, b, c, d, e, f);
        System.out.println(equation.getA() + "*x" + (equation.getB() >= 0 ? "+" : "") + equation.getB() + "*y = " + equation.getE());
        System.out.println(equation.getC() + "*x" + (equation.getD() >= 0 ? "+" : "") + equation.getD() + "*y = " + equation.getF());
        if (equation.isSolvable()) {
            System.out.println("x is " + equation.getX() + " and y is " + equation.getY());
        } else {
            System.out.println("The equation has no solution");
        }
    }
}

class LinearEquation {
    private double a, b, c, d, e, f;

    public LinearEquation(double a, double b, double c, double d, double e, double f) {
        this.a = a; this.b = b; this.c = c; this.d = d; this.e = e; this.f = f;
    }
    public double getA() { return a; }
    public double getB() { return b; }
    public double getC() { return c; }
    public double getD() { return d; }
    public double getE() { return e; }
    public double getF() { return f; }

    public boolean isSolvable() { return a * d - b * c != 0; }
    public double getX() { return (e * d - b * f) / (a * d - b * c); }
    public double getY() { return (a * f - e * c) / (a * d - b * c); }
}
''')

task(id='quadratic', chapter=9, kind='Programming exercise', title='Quadratic equations',
 brief=['Design a class `QuadraticEquation` for `ax² + bx + c = 0`.'],
 requirements=['Private fields `a, b, c` and a constructor taking all three.', 'Getters `getA()`, `getB()`, `getC()`.', '`getDiscriminant()` returns `b*b - 4*a*c`.', '`getRoot1()` and `getRoot2()` return `(-b ± √discriminant) / 2a`. If the discriminant is negative they return 0.', 'The test prints two roots when the discriminant is positive, one root when it is 0, otherwise "The equation has no roots".'],
 stdin='1 -7 6\n',
 starter='''import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner input = new Scanner(System.in);
        System.out.print("Enter a, b, c: ");
        double a = input.nextDouble(), b = input.nextDouble(), c = input.nextDouble();
        QuadraticEquation equation = new QuadraticEquation(a, b, c);
        System.out.println(equation.getA() + "*x*x" + (equation.getB() >= 0 ? "+" : "") + equation.getB() + "*x" + (equation.getC() >= 0 ? "+" : "") + equation.getC() + "=0");
        double discriminant = equation.getDiscriminant();
        if (discriminant < 0) {
            System.out.println("The equation has no roots");
        } else if (discriminant == 0) {
            System.out.println("The root is " + equation.getRoot1());
        } else {
            System.out.println("The roots are " + equation.getRoot1() + " and " + equation.getRoot2());
        }
    }
}

// TODO: write the QuadraticEquation class here.
''',
 hint='Use `Math.sqrt(getDiscriminant())`. Check `getDiscriminant() < 0` first and return 0 in that case.',
 solution='''import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner input = new Scanner(System.in);
        System.out.print("Enter a, b, c: ");
        double a = input.nextDouble(), b = input.nextDouble(), c = input.nextDouble();
        QuadraticEquation equation = new QuadraticEquation(a, b, c);
        System.out.println(equation.getA() + "*x*x" + (equation.getB() >= 0 ? "+" : "") + equation.getB() + "*x" + (equation.getC() >= 0 ? "+" : "") + equation.getC() + "=0");
        double discriminant = equation.getDiscriminant();
        if (discriminant < 0) {
            System.out.println("The equation has no roots");
        } else if (discriminant == 0) {
            System.out.println("The root is " + equation.getRoot1());
        } else {
            System.out.println("The roots are " + equation.getRoot1() + " and " + equation.getRoot2());
        }
    }
}

class QuadraticEquation {
    private double a, b, c;

    public QuadraticEquation(double a, double b, double c) {
        this.a = a; this.b = b; this.c = c;
    }
    public double getA() { return a; }
    public double getB() { return b; }
    public double getC() { return c; }

    public double getDiscriminant() { return b * b - 4 * a * c; }

    public double getRoot1() {
        if (getDiscriminant() < 0) return 0;
        return (-b + Math.sqrt(getDiscriminant())) / (2 * a);
    }
    public double getRoot2() {
        if (getDiscriminant() < 0) return 0;
        return (-b - Math.sqrt(getDiscriminant())) / (2 * a);
    }
}
''')

task(id='location', chapter=9, kind='Programming exercise', title='The Location class',
 brief=['Design a class `Location` that records the largest value of a two-dimensional array and where it is.'],
 requirements=['Public fields `row` and `column` (int) and `maxValue` (double).', 'Write `public static Location locateLargest(double[][] a)` that returns the location of the largest element.', 'The program reads the number of rows and columns, then the numbers, and prints the largest value with its row and column.'],
 stdin='3 4\n23.5 35 2 10\n4.5 3 45 3.5\n35 44 5.5 9.6\n',
 starter='''import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner input = new Scanner(System.in);
        System.out.print("Enter the number of rows and columns of the array: ");
        int numberOfRows = input.nextInt();
        int numberOfColumns = input.nextInt();
        double[][] a = new double[numberOfRows][numberOfColumns];
        System.out.println("Enter the array: ");
        for (int i = 0; i < a.length; i++)
            for (int j = 0; j < a[i].length; j++)
                a[i][j] = input.nextDouble();

        Location location = locateLargest(a);
        System.out.println("The location of the largest element is "
            + location.maxValue + " at (" + location.row + ", " + location.column + ")");
    }

    // TODO: write locateLargest here.
}

// TODO: write the Location class here.
''',
 hint='Start with `maxValue = a[0][0]` at row 0, column 0, then loop over every element and update the three fields whenever you find a bigger one.',
 solution='''import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner input = new Scanner(System.in);
        System.out.print("Enter the number of rows and columns of the array: ");
        int numberOfRows = input.nextInt();
        int numberOfColumns = input.nextInt();
        double[][] a = new double[numberOfRows][numberOfColumns];
        System.out.println("Enter the array: ");
        for (int i = 0; i < a.length; i++)
            for (int j = 0; j < a[i].length; j++)
                a[i][j] = input.nextDouble();

        Location location = locateLargest(a);
        System.out.println("The location of the largest element is "
            + location.maxValue + " at (" + location.row + ", " + location.column + ")");
    }

    public static Location locateLargest(double[][] a) {
        Location loc = new Location();
        loc.maxValue = a[0][0];
        for (int i = 0; i < a.length; i++) {
            for (int j = 0; j < a[i].length; j++) {
                if (a[i][j] > loc.maxValue) {
                    loc.maxValue = a[i][j];
                    loc.row = i;
                    loc.column = j;
                }
            }
        }
        return loc;
    }
}

class Location {
    public int row;
    public int column;
    public double maxValue;
}
''')

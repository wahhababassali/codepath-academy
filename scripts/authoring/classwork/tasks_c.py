from tasks_b import task

PRODUCT = '''class Product {
    private String productName;
    private int productCode;
    private double unitCost;
    private boolean inCurrentProductLine;

    public Product(String productName, int productCode, double unitCost, boolean inCurrentProductLine) {
        this.productName = productName;
        this.productCode = productCode;
        this.unitCost = unitCost;
        this.inCurrentProductLine = inCurrentProductLine;
    }

    public String getProductName() { return productName; }
    public int getProductCode() { return productCode; }
    public double getUnitCost() { return unitCost; }
    public boolean isInCurrentProductLine() { return inCurrentProductLine; }

    public void setProductName(String productName) { this.productName = productName; }
    public void setProductCode(int productCode) { this.productCode = productCode; }
    public void setUnitCost(double unitCost) { this.unitCost = unitCost; }
    public void setInCurrentProductLine(boolean inCurrentProductLine) { this.inCurrentProductLine = inCurrentProductLine; }

    public String toString() {
        return "Product description: " + productName
            + ", product code: " + productCode
            + ", unit cost: " + unitCost
            + ", in current product line: " + inCurrentProductLine;
    }
}
'''

task(id='shop1', chapter=0, kind='Project', title='Project 1: ShopV1.0 (Product and Driver)',
 brief=['We recap object-oriented ideas with a class called `Product`. It stores a product\'s name, code, unit cost and whether it is in the current product line.', 'The `Driver` class is the entry point: it contains `main`, creates the objects and starts the program. It holds no business logic itself, it just drives the other classes.', 'The class diagram from the assignment lists these members. The wording of `toString` is not fixed by the assignment, so this version chooses its own.'],
 requirements=['`Product` has private fields `productName`, `productCode`, `unitCost`, `inCurrentProductLine`.', 'Constructor `Product(String, int, double, boolean)`.', 'Getters `getProductName`, `getProductCode`, `getUnitCost`, `isInCurrentProductLine` and setters for all four fields.', '`toString()` returns the details as a String.', '`Driver` (here `Main`) reads the details from the console, creates a `Product` and prints it.'],
 stdin='Laptop\n101\n899.99\ny\n',
 starter='''import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner input = new Scanner(System.in);
        System.out.print("Enter the Product Name: ");
        String name = input.nextLine();
        System.out.print("Enter the Product Code: ");
        int code = Integer.parseInt(input.nextLine().trim());
        System.out.print("Enter the Unit Cost: ");
        double cost = Double.parseDouble(input.nextLine().trim());
        System.out.print("Is this product in your current line (y/n): ");
        boolean current = input.nextLine().trim().equalsIgnoreCase("y");

        // TODO: create a Product from the values above and print it.
    }
}

// TODO: write the Product class (fields, constructor, getters, setters, toString).
''',
 hint='Start with the four private fields and the constructor. Then add getters and setters (`isInCurrentProductLine` for the boolean). In `main` write `Product p = new Product(name, code, cost, current); System.out.println(p);`.',
 solution='''import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner input = new Scanner(System.in);
        System.out.print("Enter the Product Name: ");
        String name = input.nextLine();
        System.out.print("Enter the Product Code: ");
        int code = Integer.parseInt(input.nextLine().trim());
        System.out.print("Enter the Unit Cost: ");
        double cost = Double.parseDouble(input.nextLine().trim());
        System.out.print("Is this product in your current line (y/n): ");
        boolean current = input.nextLine().trim().equalsIgnoreCase("y");

        Product p = new Product(name, code, cost, current);
        System.out.println(p);
    }
}

''' + PRODUCT)

STORE20 = '''class Store {
    private Product[] products;
    private int total;

    public Store(int capacity) {
        products = new Product[capacity];
    }

    public boolean isFull() { return total == products.length; }
    public boolean isEmpty() { return total == 0; }

    public boolean add(Product product) {
        if (isFull()) return false;
        products[total++] = product;
        return true;
    }

    public String listProducts() {
        if (isEmpty()) return "No products in the store";
        String s = "";
        for (int i = 0; i < total; i++) s += i + ": " + products[i] + "\\n";
        return s;
    }
'''
DRIVER_BASE = '''public class Main {
    private Scanner input = new Scanner(System.in);
    private Store store;

    public static void main(String[] args) {
        Main driver = new Main();
        driver.processOrder();
        driver.printProducts();%s
    }

    private void processOrder() {
        System.out.print("How many Products would you like to have in your Store? ");
        int size = Integer.parseInt(input.nextLine().trim());
        store = new Store(size);
        for (int i = 0; i < size; i++) addProduct();
    }

    private void addProduct() {
        System.out.print("Enter the Product Name: ");
        String name = input.nextLine();
        System.out.print("Enter the Product Code: ");
        int code = Integer.parseInt(input.nextLine().trim());
        System.out.print("Enter the Unit Cost: ");
        double cost = Double.parseDouble(input.nextLine().trim());
        System.out.print("Is this product in your current line (y/n): ");
        boolean current = input.nextLine().trim().equalsIgnoreCase("y");
        store.add(new Product(name, code, cost, current));
    }

    private void printProducts() {
        System.out.println("List of Products are:");
        System.out.println(store.listProducts());
    }
%s}

'''
STDIN2 = '3\nProduct1\n1\n45.99\ny\nProduct2\n2\n12.99\nn\nProduct3\n3\n23.50\ny\n'

task(id='shop2', chapter=0, kind='Project', title='Project 2: ShopV2.0 (the Store class)',
 brief=['In ShopV1.0 the `Product` class stores one product. In ShopV2.0 a new `Store` class maintains a collection of `Product` objects (an array). The `Driver` now lets the user decide how many products to store.', 'The `Product` class (as in V1.0) and the `Driver` class are given. You write `Store`.'],
 requirements=['`Store(int capacity)` creates the `Product[] products` array.', 'Private fields `products` (Product[]) and `total` (int, how many are stored).', '`isFull()` and `isEmpty()`.', '`add(Product)` stores the product and returns true, or returns false when the store is full.', '`listProducts()` returns the stored products as text, or "No products in the store" when empty.'],
 stdin=STDIN2,
 starter='import java.util.Scanner;\n\n' + DRIVER_BASE % ('', '') + '''// TODO: write the Store class: constructor, isFull, isEmpty, add, listProducts.
class Store {
}

''' + PRODUCT,
 hint='Keep `total` as both the number of products and the index of the next free slot: `products[total++] = product;`. `isFull` is `total == products.length`.',
 solution='import java.util.Scanner;\n\n' + DRIVER_BASE % ('', '') + STORE20 + '}\n\n' + PRODUCT)

EXTRA_MAIN = '''
        driver.printCurrentProducts();
        driver.printAverageProductPrice();
        driver.printCheapestProduct();
        driver.printProductsAboveAPrice();'''
DRIVER_METHODS = '''
    private void printCurrentProducts() {
        System.out.println("List of CURRENT Products are:");
        System.out.println(store.listCurrentProducts());
    }

    private void printAverageProductPrice() {
        double averagePrice = store.averageProductPrice();
        if (averagePrice == -1) System.out.println("There are no products in the store");
        else System.out.println("The average product price is: " + averagePrice);
    }

    private void printCheapestProduct() {
        Product cheapestProduct = store.cheapestProduct();
        if (cheapestProduct == null) System.out.println("There are no products in the store.");
        else System.out.println("The cheapest product is: " + cheapestProduct.getProductName());
    }

    private void printProductsAboveAPrice() {
        System.out.print("View the products costing more than this price: ");
        double price = Double.parseDouble(input.nextLine().trim());
        System.out.println(store.listProductsAboveAPrice(price));
    }
'''
STORE21 = STORE20 + '''
    public String listCurrentProducts() {
        if (isEmpty()) return "No products in the store";
        String s = "";
        for (int i = 0; i < total; i++)
            if (products[i].isInCurrentProductLine()) s += i + ": " + products[i] + "\\n";
        return s;
    }

    public Product cheapestProduct() {
        if (isEmpty()) return null;
        Product cheapest = products[0];
        for (int i = 1; i < total; i++)
            if (products[i].getUnitCost() < cheapest.getUnitCost()) cheapest = products[i];
        return cheapest;
    }

    public double averageProductPrice() {
        if (isEmpty()) return -1;
        double sum = 0;
        for (int i = 0; i < total; i++) sum += products[i].getUnitCost();
        return sum / total;
    }

    public String listProductsAboveAPrice(double price) {
        if (isEmpty()) return "No products in the store";
        String s = "";
        for (int i = 0; i < total; i++)
            if (products[i].getUnitCost() > price) s += i + ": " + products[i] + "\\n";
        return s;
    }
}

'''
STORE_STUB = STORE20 + '''
    // TODO: public String listCurrentProducts()   (empty store: "No products in the store")
    // TODO: public Product cheapestProduct()      (empty store: null)
    // TODO: public double averageProductPrice()   (empty store: -1)
    // TODO: public String listProductsAboveAPrice(double price)   (empty store: "No products in the store")
}

'''
task(id='shop21', chapter=0, kind='Project', title='Project 3: ShopV2.1 (methods operating on arrays)',
 brief=['Starting from your completed ShopV2.0, add four methods to `Store` that work through the array, then call them from `Driver` (here `Main`) and print the output.', 'The `Store` below already has the V2.0 methods, and `Main` already has the four print methods. Write the four missing `Store` methods.'],
 requirements=['`public String listCurrentProducts()`: if the store is empty return "No products in the store", otherwise a String with the products where `isInCurrentProductLine()` is true.', '`public Product cheapestProduct()`: null when empty, otherwise the whole `Product` object with the lowest unit cost.', '`public double averageProductPrice()`: -1 when empty, otherwise the total of the unit costs divided by the number of products entered.', '`public String listProductsAboveAPrice(double price)`: "No products in the store" when empty, otherwise the products whose unit cost is above `price`.', '`Driver` prints: the current products, the average price, the cheapest product and the products above a price read from the user.'],
 stdin=STDIN2 + '20\n',
 starter='import java.util.Scanner;\n\n' + DRIVER_BASE % (EXTRA_MAIN, DRIVER_METHODS) + STORE_STUB + PRODUCT,
 hint='Always loop only up to `total`, not `products.length`, because the array may have empty slots. For `cheapestProduct` start with `products[0]` and replace it whenever you meet a lower `getUnitCost()`.',
 solution='import java.util.Scanner;\n\n' + DRIVER_BASE % (EXTRA_MAIN, DRIVER_METHODS) + STORE21 + PRODUCT)

if __name__ == '__main__':
    import json, subprocess, os, tempfile, sys
    from tasks_a import T
    order = {9: 0, 10: 1, 11: 2, 0: 3}
    T.sort(key=lambda t: order[t['chapter']])
    out = []
    for t in T:
        d = tempfile.mkdtemp(prefix='k_', dir='/tmp/claude-0/-home-claude/d0477a92-9133-5cde-b270-dd0013b284ba/scratchpad/gen')
        open(d + '/Main.java', 'w').write(t['solution'])
        c = subprocess.run(['javac', 'Main.java'], cwd=d, capture_output=True, text=True)
        if c.returncode:
            print('COMPILE FAIL', t['id'], c.stderr[-800:]); sys.exit(1)
        r = subprocess.run(['java', 'Main'], cwd=d, input=t['stdin'], capture_output=True, text=True, timeout=20)
        if r.returncode:
            print('RUN FAIL', t['id'], r.stderr[-600:]); sys.exit(1)
        t['expectedOutput'] = r.stdout
        print('OK', t['id'], len(r.stdout), 'chars')
        out.append({'id': t['id'], 'chapter': t['chapter'], 'title': t['title'], 'kind': t['kind'], 'brief': t['brief'], 'requirements': t['requirements'], 'starterCode': t['starter'], 'stdin': t['stdin'], 'expectedOutput': r.stdout, 'hint': t['hint'], 'solution': t['solution']})
    open('/home/claude/codepath-academy/src/content/classwork/tasks.json', 'w').write(json.dumps(out, indent=1, ensure_ascii=False))

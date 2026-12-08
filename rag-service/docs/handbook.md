Module-2: Operators, Type conversion and Type casting
Operators in C, Type conversion and typecasting.
Decision control and Looping statements: Introduction to decision control,
Conditional branching statements, iterative statements, nested loops, break
and continue statements, goto statement.
Operator?
An operator is a symbol that tells the computer to perform certain mathematical
logical manipulations.
Operators used in programs to evaluate data and variables.
Operand?
Operand is a variable or constant which returns an value.
Example: a + b Here „a" and „b“ are operands. + is operator.
or
Expression: A sequence of operands and operators that reduces to single value is an
expression.
C language supports a lot of operators to be used in expressions. These operators can
be categorized into the following major groups:
Arithmetic operators
Relational Operators
Equality Operators
Logical Operators
Unary Operators
Conditional Operators
Bitwise Operators
Assignment operators
Comma Operator
Sizeof Operator
Arithmetic operators:
This operator used for numeric calculation. These are of either Unary arithmetic
operator, Binary arithmetic operator. Where Unary arithmetic operator required only
one operand such as +,-, ++, --,!, tiled. And these operators are addition, subtraction,
multiplication, division. Binary arithmetic operator on other hand required two
vtucode.in Page 1
Module-2: Operators, Type conversion and Type casting
operand and its operators are +(addition), -(subtraction), *(multiplication), /(division),
%(modulus). But modulus cannot applied with floating point operand as well as there
are no exponent operator in c. Unary (+) and Unary (-) is different from addition and
subtraction. When both the operand are integer then it is called integer arithmetic and
the result is always integer. When both the operand are floating point then it is called
floating arithmetic and when operand is of integer and floating point then it is called
mix type or mixed mode arithmetic. And the result is in float type.
Arithmetic operators are given below; Let us assume a=9, b=3;
Note: Modulus operator is used to find the reminder of the integer division. This cannot
be used on float and double operands.
OPERATION OPERATOR SYNTAX COMMENT RESULT
Multiply *
a * b result = a * b 27
Divide / a/b result = a / ь 3
Addition + a + b result = a + b 12
Subtraction a-b result = a - Ь 6
Modulus 8 a % b result = a 8 b 이
{
WAP to perform addition, subtraction, division, integer division, multiplication
and modulo division of 2 numbers.
#include <stdio.h>
void main
float a=5.0,b=2.0,A,S,M,D;
int ID,R;
A=a+b;//A=7.0
S=a-b;//S=3.0
M=a*b;//M=10.0
D=a/b;//D=2.5
printf("\n%f\n%f\n%f\n%f",A,S,M,D);
vtucode.in Page 2
int c,d;
c=a;
d=b;
ID=c/d;//ID=2
R=c%d;//R=1
printf("\n%d\n%d",ID,R);
Module-2: Operators, Type conversion and Type casting
Relational operators:
• Also known as a comparison operator, it is an operator that compares two values.
Expressions that contain relational operators are called relational expressions.
Relational operators return true or false value, depending on whether the conditional
relationship between the two operands holds or not.
OPERATOR
<
>
>=
MEANING
LESS THAN
GREATER THAN
LESS THAN OR EQUAL
TO
GREATER THAN EQUAL
TO
EXAMPLE
3<5 GIVES 1
7>9 GIVES 0
100 <= 100 GIVES 1
50>=100 GIVESO
Equality operators
• C language supports two kinds of equality operators to compare their operands for
strict equality or inequality. They are equal to (==) and not equal to (!=) operator.
• The equality operators have lower precedence than the relational operators.
vtucode.in Page 3
OPERATOR
==
!=
Module-2: Operators, Type conversion and Type casting
MEANING
RETURNS 1 IF BOTH OPERANDS ARE EQUAL, O
OTHERWISE
RETURNS 1 IF OPERANDS DO NOT HAVE THE
SAME VALUE, O OTHERWISE
Example to showcase Relational and Equality operators
#include<stdio.h>
void main)
{|
int a=10,b=20;
printf("\n %d < %d = %d",a,b,a<b);//1
printf("\n %d > %d = %d",a,b,a>b);//0
printf("\n %d <= %d = %d",a,b,a<=b);//1
printf("\n %d > %d = %d",a,b,a>=b);//0
}
printf("\n %d == %d = %d",a,b,a==b);//0
printf("\n %d != %d = %d",a,b,a!=b);//1
Logical operators
• Operator used with one or more operand and return either value zero (for false) or
one (for true). The operand may be constant, variables or expressions. And the
expression that combines two or more expressions is termed as logical expression.
• C language supports three logical operators. They are- Logical AND (&&), Logical OR
([[) and Logical NOТ (!).
• As in case of arithmetic expressions, the logical expressions are evaluated from left to
right.
vtucode.in Page 4
Module-2: Operators, Type conversion and Type casting
A B A &&&B A B AB A !A
이 이 이 이 이 Ο
이 1 이 이 1 1 이 1
1 이 이
1 이 1
1 1 1 1 1 1
1 이
Example:
#include <stdio.h>
void main)
{
int a, b;
printf("Enter the value of a (0 or 1): ");
scanf("%d", &a);//Input a=0
printf("Enter the value of b (0 or 1): ");
scanf("%d", &b);//Input b=1
printf("Logical AND (a && b): %d\n", a && b);//0
printf("Logical OR (a || b): %d\n", a || b);//1
printf("Logical NOT (!a): %d, !b: %d\n", !a, !b);//0
Example using equality and logical operators
#include <stdio.h>
{
void main)
int a=5,b=5,c=10,R;
R=(a==b)&&(c>b);
printf("(a==b)&&(c>b) is %d\n",R);//1
R=(a==b)&&(c<b);
printf("(a==b)&&(c<b) is %d\n",R);//0
vtucode.in Page 5
R=(a==b)||(c<b);
Module-2: Operators, Type conversion and Type casting
printf("(a==b)||(c<b) is %d\n",R);//1
R=!(a!=b);
printf("! (a!=b) is %d\n",R);//1
R=!(a==b);
printf("!(a==b) is %d\n",R);//0
Unary operator
• Unary operators act on single operands.
C language supports three unary operators. They are unary minus(-), increment(++)
and decrementoperators(--).
1.
The increment operator is a unary operator that increases the value of its operand by
Similarly, the decrement operator decreases the value of its operand by 1.
Unary minus:
• When an operand is preceded by a minus sign, the unary operator negates its value.
Example:
#include <stdio.h>
void mainO
{
int a,b=10;
a=-(b);
printf("%d",a);//-10
}
Postfix increment/decrement operator:
Example:
y=x++
vtucode.in Page 6

Module-2: Operators, Type conversion and Type casting
Operatorsin C, Type conversion and typecasting.
Decision control and Looping statements: Introduction to decision control,
Conditional branching statements, iterative statements, nested loops, break
and continue statements, goto statement.
Operator?
An operator is a symbol that tells the computer to perform certain mathematical or
logical manipulations.
Operators used in programs to evaluate data and variables.
Operand?
Operand is a variable or constant which returns an value.
Example: a + b Here ,a" and ,b* are operands. + is operator.
Expression: A sequence of operands and operators that reduces to single value is an
expression.
C language supports a lot of operators to be used in expressions. These operators can
be categorized into the following major groups:
Arithmetic operators
Relational Operators
Equality Operators
Logical Operators
Unary Operators
Conditional Operators
Bitwise Operators
Assignment operators
Comma Operator
Sizeof Operator
Arithmetic operators:
This operator used for numeric calculation. These are of either Unary arithmetic
operator, Binary arithmetic operator. Where Unary arithmetic operator required only
one operand such as +,-, ++, --,], tiled. And these operators are addition, subtraction,
multiplication, division. Binary arithmetic operator on other hand required two
vtucode.in Page1
Module-2: Operators, Type conversion and Type casting
operand and its operators are +(addition), -(subtraction), *(multiplication), /(division),
% (modulus). But modulus cannot applied with floating point operand as well as there
are no exponent operator in c¢. Unary (+) and Unary (-) is different from addition and
subtraction. When both the operand are integer then it is called integer arithmetic and
the result is always integer. When both the operand are floating point then it is called
floating arithmetic and when operand is of integer and floating point then it is called
mix type or mixed mode arithmetic . And the result is in float type.
Arithmetic operators are given below; Let us assume a=9, b=3;
Note: Modulus operator is used to find the reminder of the integer division. This cannot
be used on float and double operands.
OPERATION OPERATOR | SYNTAX
Multiply * a*b
Divide / a/b result =a / b K v 3
Addition + atb ‘result'='a + b 12
Subtraction = R - b result = a — b 6
Modulus % a%hb result = a % b 0 L
WAP to perform addition, subtraction, division, integer division, multiplication
and modulo division of 2 numbers.
#include <stdio.h>
void main()
{
float a=5.0,b=2.0,A,S,M,D;
int ID,R;
A=a+b;//A=7.0
S=a-b;//S=3.0
M=a*b;//M=10.0
D=a/b;//D=2.5
printf("\n%f\n%f\n%A\n%f",A,S,M,D);
vtucode.in Page 2
Module-2: Operators, Type conversion and Type casting
int ¢, d;
c=a;
d=b;
ID=c/d;//1D=2
R=c%d;//R=1
printf("\n%d\n%d",ID,R);
}
Relational operators:
» Also known as a comparison operator, it is an operator that compares two values.
* Expressions that contain relational operators are called relational expressions.
* Relational operators return true or false value, depending on whether the conditional
relationship between the two operands holds or not.
LESS THAN 3<5GIVES1
— —_— —
> GREATER THAN 7>9 GIVES 0
<= & THA}}J(?R SRR, 100<=100 GIVES 1
—ey
GREATER THAN EQUAL TO 50>=100 GIVES 0
Equality operators
* C Ianguage supports two kinds of equality operators to compare their operands for
strict equality or inequality. They are equal to (==) and not equal to (!=) operator.
* The equality operators have lower precedence than the relational operators.
vtucode.in Page 3
Module-2: Operators, Type conversion and Type casting
|OPERATOR MEANING
== RETURNS 1 IF BOTH OPERANDS ARE EQUAL, 0
OTHERWISE
1= RETURNS 1 IF OPERANDS DO NOT HAVE THE
SAME VALUE, 0 OTHERWISE !
Example to showcase Relational and Equality operators
#include<stdio.h>
void main()
{
int a=10,b=20;
printf("\n %d < %d = %d",a,b,a<b);//1
printf("\n %d > %d = %d",a,b,a>b);//0
printf("\n %d <= %d = %d",a,b,a<=b);//1
printf("\n %d > %d = %d",a,b,a>=b);//0
printf("\n %d == %d = %d",a,b,a==b);//0
printf("\n %d != %d = %d",a,b,a!=b);//1
}
Logical operators
* Operator used with one or more operand and return either value zero (for false) or
one (for true). The operand may be constant, variables or expressions. And the
expression that combines two or more expressions is termed as logical expression.
* C language supports three logical operators. They are- Logical AND (&&), Logical OR
(1) and Logical NOT ().
» As in case of arithmetic expressions, the logical expressions are evaluated from left to
right.
vtucode.in Page 4
Module-2: Operators, Type conversion and Type casting
Example:
#include <stdio.h>
void main()
{
int a, b;
printf("Enter the value ofa (0 or 1): ");
scanf("%d", &a);//Input a=0
printf("Enter the value of b (0 or 1): *);
scanf("%d", &b);//Input b=1
printf("Logical AND (a && b): %d\n", a && b);//0
printf("Logical OR (a || b): %d\n", a || b);//1
printf("Logical NOT (!a): %d, !'b: %d\n", !a, 'b);//0
}
Example using equality and logical operators
#include <stdio.h>
void main()
{
int a=5,b=5,c=10,R;
R=(a==b)&&(c>b);
printf("(a==b)&&(c>b) is %d\n",R);//1
R=(a==b)&&(c<b);
printf("(a==b)&&(c<b) is %d\n",R);//0
vtucode.in Page5
Module-2: Operators, Type conversion and Type casting
R=(a==b)|| (c<b);
printf(" (a==b)||(c<b) is %d\n",R);//1
R=!(al=b);
printf("!(a!=b) is %d\n",R);//1
R=!(a==b);
printf("!(a==b) is %d\n",R);//0
}
Unary operator
» Unary operators act on single operands.
* C language supports three unary operators. They are unary minus(-), increment(++)
and decrement operators(--).
* The increment operator is a unary operator that increases the value of its operand by
1.
» Similarly, the decrement operator decreases the value of its operand by 1.
Unary minus:
* When an operand is preceded by a minus sign, the unary operator negates its value.
Example:
#include <stdio.h>
void main()
{
inta,b=10;
a=-(b);
printf("%d",a); //-10
}
Postfix increment/decrement operator:
Example:
y=x++
vtucode.in Page 6
Module-2: Operators, Type conversion and Type casting
Can also be written as
y=x%;
xX=x+1;
y=x-- can also be written as
y=x;
x=x-1;
Prefix increment/decrement operator:
Example:
y=++X
Can also be written as
x=x+1;
y=x;
y=--x can also be written as
x=x-1;
y=x;
Example:
#include <stdio.h>
void main()
{
int a=10;
printf("++a=%d\n",++a);//1
printf("--a=%d\n",--a);//10
printf("a++=%d\n",a++);//10
printf("a--=%d\n",a--);//11
}
vtucode.in Page7
Module-2: Operators, Type conversion and Type casting
Conditional operator:
« The conditional operator operator (?:) is just like an if .. else statement that can be
written within expressions.
* The syntax of the conditional operator is
expl ? exp2: exp3
Here, expl is evaluated first. If it is true then exp2 is evaluated and becomes
the result of the expression, otherwise exp3 is evaluated and becomes the result
of the expression.
Example: To check if eligible to vote or not:
#include <stdio.h>
void main()
{
int age=17;
(age>=18)7printf("Eligible to vote"):printf("Not Eligible to vote");
}
Example: To find largest of 2 numbers.
#include <stdio.h>
void main()
{
inta=10,b=5,c=16,large;
large=(a>b)?a:b;
printf(“%d" large);
}
Example: To find largest of 3 numbers.
#include <stdio.h>
void main()
{
int a=10,b=5,c=16,large;
vtucode.in Page 8
Module-2: Operators, Type conversion and Type casting
large=(a>b)?(a>c?a:c):(b>c?b:c);
printf(“%d" large);
}
Bitwise operator
* Bitwise operators perform operations at bit level. These operators include: bitwise
AND, bitwise OR, bitwise XOR and shift operators.
* The bitwise AND operator (&) is a small version of the boolean AND (&&) as it
performs operation on bits instead of bytes, chars, integers, etc. Bit in the first operand
is ANDed with corresponding bit in the second operand.
» The bitwise OR operator (|) is a small version of the boolean OR (||} as it
performs operation on bits instead of bytes, chars, integers, etc. Bit in the first operand
is ORed with corresponding bit in the second operand.
* The bitwise NOT (~), or complement, is a unary operation that performs logical
negation on each bit of the operand. By performing negation of each bit, it actually
produces the ones' complement of the given binary value.
* The bitwise XOR operator (®) performs operation on individual bits of the
operands. The result of XOR operation is shown in the table
« Bitwise left shift(<<): When we apply left shift, every bit in the operand is shifted to
left by one place.
Example: if x= 0001 1101
then x<<1=0011 1010.
if x= 0001 1101
then x<<4=1101 0000
 Bitwise right shift(>>): When we apply right shift, every bit in the operand is
shifted to right by one place.
Example: if x= 0001 1101
then x>>1=0000 1110
vtucode.in Page9
Module-2: Operators, Type conversion and Type casting
if x= 0001 1101
then x>>4=0000 0001
Example of Bitwise operator:
#include<stdio.h>
void main()
{
int a=27,b=39;
printf(“a&b=%d\n",a&b);//3
printf(“a|b=%d\n",a|b);//63
printf(“~a=%d\n",~a);//-28
printf(“a*b=%d\n",a*b);//60
printf("a<<1=%d\n",a<<1);//54
printf(“b>>1=%d\n",b>>1);//19
}
Assignment operator
 The assignment operator is responsible for assigning values to the variables.
* While the equal sign (=) is the fundamental assignment operator, C also supports
other assignment operators that provide shorthand ways to represent common variable
assignments. They are shown in the table.
SYNTAX EQUIVALENT TO
1 /= variable /= expression variable = variable / expression
N - variable *= expression variable = variable * expression
3 += variable += expression variable = variable + expression
-= variable -= expression variable = variable - expression
&= |variable &= expression variable = variable & expression
A= variable A= expression|variable = variable * expression
<<= variable <<= amount | variable = variable << amount |
>>= variable >>= amount | variable = variable >> amount
vtucode.in Page 10
Module-2: Operators, Type conversion and Type casting
#include <stdio.h>
void main()
{ inta=5,c=10;
printf("c/=a=%d\n",c/=a); //c=c/a,c=2
printf("c*=a=%d\n",c*=a); //c=c*a,c=10
printf("c-=a=%d\n",c-=a); //c=c-a,c=5
printf("c+=a=%d\n",c+=a); //c=c+a,c=10
printf("c&=a=%d\n",c&=a); //c=c&a,c=0
printf("c*=a=%d\n",c*=a); //c=c”a,c=5
printf("c<<=a=%d\n",c<<=a); //c=c<<a,c=160
printf("c>>=a=%d\n",c>>=a); //c=c>>a,c=5}
Comma operator
* The comma operator in C takes two operands.
* It works by evaluating the first and discarding its value, and then evaluates the
second and returns the value as the result of the expression.
« Comma separated operands when chained together are evaluated in left-to-right
sequence with the right-most value yielding the result of the expression.
* Among all the operators, the comma operator has the lowest precedence. For
example,
int a=2, b=3, x=0;
x = (++a, b+=a);
++a=> g=a+1
a=3
b+=a=> b=b+a
b=3+3=6
Now, the value of x = 6.
Size of operator
* The comma operator in C takes two operands.
vtucode.in Page 11
Module-2: Operators, Type conversion and Type casting
sizeof is a unary operator used to calculate the sizes of data types.
It can be applied to all data types.
The operator returns the size of the variable, data type or expression in bytes.
* 'sizeof' operator is used to determine the amount of memory space that the
variable/expression/data type will take.
#include <stdio.h>
void main()
{
int a;
float b;
double c;
char d;
printf("size=%u\n",sizeof(a));
printf("size=%u\n",sizeof(b));
printf("size=%u\n",sizeof(c));
printf("size=%u\n",sizeof(d));}
Type Conversion
« Type conversion and type casting of variables refers to changing a variable of one
data type into another.
* While type conversion is done implicitly, casting has to be done explicitly by the
programmer. We will discuss both of them here.
« Type conversion is done when the expression has variables of different data types.
So to evaluate the expression, the data type is promoted from lower to higher level
where the hierarchy of data types can be given as: double, float, long, int, short and
char.
» For example, type conversion is automatically done when we assign an integer
value to a floating point variable.
For ex,
float x;
inty =3;
vtucode.in Page 12
Module-2: Operators, Type conversion and Type casting
X=Yy;
Now, x = 3.0,
Type Casting
» Type casting is also known as forced conversion. It is done when the value of a
higher data type has to be converted in to the value of a lower data type. For example,
we need to explicitly type cast an integer variable into a floating point variable.
float salary = 10000.00;
int sal;
sal = (int) salary;
» Typecasting can be done by placing the destination data type in parentheses
followed by the variable name that has to be converted.
vtucode.in Page 13
Module-2: Decision control and looping statements
Decision control and Looping statements: Introduction to decision control,
Decision control statements:
e Decision control statements are used to alter the flow of a sequence of instructions.
e These statements help to jump from one part of the program to another depending
on whether a particular condition is satisfied or not.
e Generally C program statement is executed in a order in which they appear in the
program. But sometimes we use decision making condition for execution only a part of
program that is called control statement.
e Control statement defined how the control is transferred from one part to the other
part of the program.
e These decision control statements include
1. If statement
2. If else statement
3. If else if statement
4. Switch statement
if-Statement
« If statement is the simplest form of decision control statements that is frequently
used in decision making.
* First the test expression is evaluated. If the test expression is true, the statement of
if block (statement 1 to n) are executed otherwise these statements will be skipped and
the execution will jump to statement x.
FALSE
Test
Expression
‘ Statement Block |
Statement x
vtucode.in Page 1
Module-2: Decision control and looping statements
WAP to determine whether a person is eligible to vote or not.
#include<stdio.h>
void main()
{
int age;
printf("Enter the age\n");
scanf("%d",&age);
if(age>=18)
{
printf("He/she is eligible to vote");
}
}
WAP to determine the character entered by the user.
#include<stdio.h>
void main()
{
char ch;
printf("Enter the character\n");
scanf("%c",&ch);
if(ch>0)
{
printf("The character has been entered");
H
if-else Statement
In the if-else construct, first the test expression is evaluated. If the expression is true,
statement block 1 is executed and statement block 2 is skipped. Otherwise, if the
expression is false, statement block 2 is executed and statement block 1 is ignored. In
vtucode.in Page 2
Module-2: Decision control and looping statements
any case after the statement block 1 or 2 gets executed the control will pass to
statement x. Therefore, statement x is executed in every case.
Test
Expression
Statement Block 1 Statement Block 2
Statement x
WAP to find if the given number is even or odd.
#include <stdio.h>
void main()
{
int a;
printf("Enter the number\n");
scanf("%d",&a);
if(a%2==0)
{ printf("the number is even"); }
else
{ printf("the number is odd"); }
}
WAP to find if the given character is a vowel or a consonant.
#include <stdio.h>
void main()
vtucode.in Page 3
Module-2: Decision control and looping statements
char ch = 'C;
if(ch=="a' || ch=="A"|| ch=="e"|| ch=="E'||ch=="{"||ch=="T"|| ch=="0"]]
ch =='0'|| ch =="u' || ch =="'U"
{ printf("The character %c is a vowel\n", ch); }
else
{ printf("The character %c is a consonant\n", ch); }
}
WAP to find largest of 2 numbers.
#include <stdio.h>
void main()
{
inta=100,b=20;
if(a<b)
printf("b is largest of 2 numbers");
else
printf("a is largest of 2 numbers");
}
WAP to enter any character. If entered in upper case then display in lower case
and vice versa.
#include<stdio.h>
void main()
{
char ch;
printf("Enter the character\n");
scanf("%c",&ch);
if(ch>="'A'&&ch<="Z")
vtucode.in Page 4
Module-2: Decision control and looping statements
printf("The entered character in lower case is %c",(ch+32));
else
printf("The entered character in upper case is %c",(ch-32));
}
WAP to find if the given year is leap year or not
The year number must be divisible by four - except for end-of-century years, which
must be divisible by 400.
Example: This means that the year 2000 was a leap year, although 1900 was not
#include<stdio.h>
void main()
{
int year;
printf("Enter any year\n");
scanf("%d",&year);
if((year%4==0)&&(year%100!=0)||(year%400==0))
{
printf("Leap year");
else
printf("Not a leap year");
vtucode.in Page 5
Module-2: Decision control and looping statements
if-else if Statement
e (C language supports if else if statements to test additional conditions apart from
the initial test expression. The if-else-if construct works in the same way as a normal if
statement.
e This process continue until there is no if statement in the last block. if one of the
condition is satisfy the condition other nested “else if” would not executed. But it has
disadvantage over if else statement that, in if else statement whenever the condition is
true, other condition are not checked. While in this case, all condition is checked.
SYNTAX OF IF-ELSE STATEMENT
if ( test 1) TRUE FALSE
{ statement block 1; Test
} Expression
else if ( test expression 2)
statement block 2; Test
? .......................... I Expression
else if (test expression N)
{
3
statement block N; Statement Block 2 Statement Block X
!
{ |
Statement Y; P
WAP to demonstrate if-else-if statement.
void main()
{
int a,b;
printf("Enter the value of a and b\n");
scanf("%d,%d",&a,&b);
if(a==b)
printf("a and b are equal”);
else if(a>b)
printf("a is greater than b");
else
printf("a is less than b"); }
vtucode.in Page 6
Module-2: Decision control and looping statements
Condition called Pitfall
It is a condition where in while using if statement, instead of using equal to(==)
assignment operator, we use = to sign. Here instead of checking the condition, the
value is assigned to the variable.
Example:
void main()
{
int a;
printf("Enter the value\n");
scanf("%d",&a);
if(a=10)//The condition should e a==10. Here instead of checking the condition ,the
value is being assigned to a.
printf("Equal™);
else
printf("not equal”);
}
WAP to check if the number is positive,negative, or equal to zero
void main()
{
int a;
printf("Enter the value of a and b\n");
scanf("%d",&a);
if(a>0)
printf("The number is positive");
else if(a<0)
printf("The number is negative");
else
printf("The numer is eqaul to zero"); }
vtucode.in Page 7
Module-2: Decision control and looping statements
A company decides to give bonus to its employee. If the employee is male he gets
5% bonus, if female she gets 10% bonus. If salary is less than 10,000, he/she
gets extra 2% bonus on salary. WAP to calculate the bonus and display the salary
which has to be given to the employee
#include<stdio.h>
void main()
{
char ch;
float sal,bonus,amt;
printf("Enter the sex of emp\n");
scanf("%c",&ch);
printf("Enter the salary\n");
scanf("%f",&sal);
if(ch=="m")
bonus=0.05%*sal;
else
bonus=0.10*sal;
if(sal<10000)
bonus=bonus+0.20*sal;
amt=sal+bonus;
printf("The salary which employee will get is %f",amt);
}
WAP to display the examination result:
Marks>=75=Distinction
<75 and >=60=First class
<60 and >=50=Second class
<50 and >=40=Third class
<40=Fail
vtucode.in Page 8
Module-2: Decision control and looping statements
void main()
{ int marks;
printf("Enter the marks\n");
scanf("%d",&marks);
if(marks>=75)
printf("Distinction");
else if(marks>=60&&marks<75)
printf("First class");
else if(marks>=50&&marks<60)
printf("Second class");
else if(marks>=50&&marks<40)
printf("Third class");
else
printf("Fail”); }
WAP to find largest of 3 numbers.
void main(){
int a,b,c;
printf("Enter a,b,c\n");
scanf("%d,%d,%d",&a,&b,&c);
if(a>b)
{
if(a>c)
printf("a is greater");
else
printf("c is greater");
vtucode.in Page9
Module-2: Decision control and looping statements
else if(b>c)
printf("b is greater");
else
printf("c is greater");
}
WAP to find largest of 3 numbers using logical and operator
#include<stdio.h>
void main()
{
int a,b,c;
printf("Enter a,b,c\n");
scanf("%d,%d,%d",&a,&b,&c);
if(a>b&&a>c)
printf("ais greater");
if(b>a&&b>c)
printf("b is greater");
if(c>a&&c>b)
printf("c is greater");
}
WAP to enter the marks of 4 subject out of 100 and then calculate total,average
and display the grade obtained.
void main() {
int m1,m2,m3,m4,total;
float avg;
printf("Enter the marks\n");
scanf("%d,%d,%d,%d",&m1,&m2,&m3,&m4);
total=m1+m2+m3+m4;
vtucode.in Page 10
Module-2: Decision control and looping statements
avg=total/4;
printf("The total of 4 sujects are %d\n",total);
printf("The average of 4 subjects are %f\n",avg);
if(avg>=75)
printf("Distinction”);
else if(avg>=60&&avg<75)
printf("First class");
else if(avg>=50&&avg<60)
printf("Second class");
else if(avg>=50&&avg<40)
printf("Third class");
else
printf("Fail");
}
Rules to use Decision control statements
* Rule 1: The expression must be enclosed in parentheses.
* Rule 2: No semicolon is placed after the if/if-else/if-else-if statement.
Semicolon is placed only after inside the statement block if required.
* Rule 3: A statement block starts and ends with curly braces. No
semicolon is placed after the opening/closing of braces.
Switch case
A switch case statement is a multi-way decision statement.
» Switch statements are used:
When there is only one variable to evaluate in the expression
When many conditions are being tested for
* Switch case statement advantages include:
1. Easy to debug, read, understand and maintain
vtucode.in Page 11
Module-2: Decision control and looping statements
2. Execute faster than its equivalent if-else construct
StmatBlockD
How switch case works?
Step 1: The switch variable is evaluated.
Step 2: The evaluated value is matched against all the present cases.
Step 3A: If the matching case value is found, the associated code is executed.
Step 3B: If the matching code is not found, then the default case is executed if
present.
Step 4A: If the break keyword is present in the case, then program control breaks
out of the switch statement.
Step 4B: If the break keyword is not present, then all the cases after the
matching case are executed.
Step 5: Statements after the switch statement are executed.
vtucode.in Page 12
Module-2: Decision control and looping statements
Example:
char grade=C’;
switch(grade)
{ case 'A"
printf("\n Excellent");
break;
case 'B":
printf("\n Good");
break;
case 'C":
printf("\n Fair");
break;
default:
printf("\n Invalid Grade");
break;
}
WAP to check if character is vowel or not.
char ch;
printf("Enter the character\n");
scanf("%c",&ch);
switch(ch)
{
case 'A":
case 'a":printf("%c is vowel",ch);
break;
case 'E":
vtucode.in Page 13
Module-2: Decision control and looping statements
case 'e":printf("%cis vowel",ch);
break;
case 'T':
case 'i":printf("%c is vowel",ch);
break;
case '0O":
case 'o":printf("%cis vowel",ch);
break;
case 'U":
case 'u':printf("%c is vowel",ch);
break;
default:printf("%c is not a vowel",ch);
}
WAP to enter a number from 1-7 and display the corresponding day of the week
using switch case.
void main() {
int day;
printf("Enter any number from 1 to 7: \n");
scanf("%d",&day);
switch(day) {
case 1l:printf("\nSunday");
break;
case 2:printf("\nMonday");
break;
case 3:printf("\nTuesday");
break;
case 4:printf("\nWednesday");
vwcodein ~~ Ppagels
—
Module-2: Decision control and looping statements
——— — —— —— ———~ — —————————————¥¢¥———+¢#¢//—— > **°__-_.__
break;
case 5:printf("\nThursday");
break;
case 6:printf("\nFriday");
break;
case 7:printf("\nSaturday");
break;
default:printf("You have entered wrong number");
}
WAP to check if the number is even or odd.
#include<stdio.h>
void main()
{
int num,rem;
printf("Enter any number: \n");
scanf("%d",&num);
rem=num%2;
switch(rem)
{
case O:printf("\nEven");
break;
case 1l:printf("\nOdd");
break;
3
Advantages of using SWITCH case:
fi
« Easy to debug.
vtucode.in Page 15
Module-2: Decision control and looping statements
» Easy to read and understand
- [Ease of maintenance as compared with its equivalent if-else.
 switch case can also be nested.
 Executes faster than if-else.
Iterative statements
[terative statements are used to repeat the execution of a list of statements, depending
on the value of an integer expression. In this section, we will discuss all these
statements.
. While loop
. Do-while loop
. For loop
while loop
The while loop is used to repeat one or more statements while a particular condition is
true.
In the while loop, the condition is tested before any of the statements in the statement
block is executed.
If the condition is true, only then the statements will be executed otherwise the control
will jump to the immediate statement outside the while loop block.
We must constantly update the condition of the while loop.
Statement x
statement block; Update the condition
expression
Statement Block
Condition
}
statement x;
Statement y
vtucode.in Page 16
Module-2: Decision control and looping statements
WAP to calculate the sum of first 10 numbers.
#include<stdio.h>
void main()
{
inti=1,sum=0;
while(i<=10)
{
sum=sum-i;
i++;
}
printf("\nsum=%d",sum);
}
WAP to print 20 horizontal asterisks.
#include<stdio.h>
void main()
{
inti=1;
while(i<=20)
{
printf("*");
i++;
}
}
WAP to calculate the sum of numbers from m ton
{
int i,j,sum=0;
vtucode.in Page 17
Module-2: Decision control and looping statements
printf("Enter value ofi: ");
scanf("%d",&i);
printf("Enter value of j: ");
scanf("%d",&j);
while(i<=j)
{
sum=sum-i;
I++;
}
printf("\nsum=%d",sum);
}
WAP to display the largest of 5 numbers using ternary operator.
{
inti=1,large,num;
while(i<=5)
{
printf("Enter the number");
scanf("%d",&num);
large=num>large?num:large;
i++;
}
printf("\n The largest of 5 numbers is:%d" large);
}
WAP to calculate the average of numbers entered by the user.
void main()
{ int num,sum,count;
vtucode.in Page 18
Module-2: Decision control and looping statements
float avg;
printf("Enter the number. Enter -1 to stop:");
scanf("%d",&num);
while(num!=-1)
{
count++;
sum+=num,;
printf("Enter the number. Enter -1 to stop:");
scanf("%d",&num);
}
avg=(float)sum/count;
printf("sum=%d\n",sumj;
printf("Avg=%f",avg); }
do-while loop
The do-while loop is similar to the while loop. The only difference is that in a do-while
loop, the test condition is tested at the end of the loop.
The body of the loop gets executed at least one time (even if the condition is false).
The do while loop continues to execute whilst a condition is true. There is no choice
whether to execute the loop or not Hence, entry in the loop is automatic there is only a
choice to continue it further or not.
The major disadvantage of using a do while loop is that it always executes at least
once, so even if the user enters some invalid data, the loop will execute.
do-while loops are widely used to print a list of options for a menu driven program.
vtucode.in Page 19
Module-2: Decision control and looping statements
WAP to calculate the average of first n numbers.
Void main()
{ intn,i=1,sum;
float avg;
printf("\nEnter the value of n:");
scanf("%d",&n);
do
{
sum+=i;
I++;
Ywhile(i<=n);
avg=(float)sum/n;
printf("Sum=%d\n",sum);
printf("Avg=%f",avg); }
WAP to display square and cube of first n natural numbers.
void main()
{ intimn;
vtucode.in Page 20
Module-2: Decision control and looping statements
printf("Enter the value of n:");
scanf("%d",&n);
i=1;
do
{
printf("\n|\t%d\t|\t%d\t|\t%d\ t|",i,i*i,i*i*i);
i+
}while(i<=n); }
WAP to list the leap year between 1900 to 1920.
void main()
{ int m=1900,n=1920;
do
{
if((m%4==0)&&(m%100!=0))||(m%400==0))
printf("%d is Leap year\n",m);
m-++;
}while(m<=n); }
WAP to read a character until * is encountered. Also count the number of upper
case,lower case and numbers entered.
void main()
{ char ch;
int lowers=0,uppers=0,numbers=0;
printf("Enter any charater\n");
scanf("%c",&ch);
do
{
if(ch>='A'&&ch<='Z")
vtucode.in Page 21
Module-2: Decision control and looping statements
uppers++;
if(ch>='a'&&ch<="'z")
lowers++;
if(ch>="0'&&ch<="9")
numbers++;
printf("\nEnter another character.Enter * to exit");
scanf("%c",&ch);
Jwhile(ch!="*");
printf("\nCount of upper case entered is %d",uppers);
printf("\nCount of lower case entered is %d",lowers);
printf("\nCount of numbers entered is %d",numbers); }
for loop
 For loop is used to repeat a task until a particular condition is true.
* The syntax of a for loop
for (initialization; condition; increment/decrement/update)
{
statement block;
}
Statement Y;
* When a for loop is used, the loop variable is initialized only once. With every
iteration of the loop, the value of the loop variable is updated and the condition is
checked. If the condition is true, the statement block of the loop is executed else, the
statements comprising the statement block of the for loop are skipped and the control
jumps to the immediate statement following the for loop body. Updating the loop
variable may include incrementing the loop variable, decrementing the loop variable or
setting it to some other value like, i +=2, where i is the loop variable.
WAP to print n natural numbers
void main()
{ intin;
vtucode.in Page 22
Module-2: Decision control and looping statements
printf("Enter the value of n: ");
scanf("%d",&n);
for(i=1;i<=n;i++)
{
printf("%d\t",i);
}
WAP to print n whole numbers
void main()
{ intin;
printf("Enter the value of n: ");
scanf("%d",&n);
for(i=0;i<=n;i++)
{
printf("%d\t",i);
}
WAP to print multiples of 4 until 40.
void main()
{ intin;
printf("Enter the value of n: ");
scanf("%d",&n);
for(i=4;i<=n;i+=4)
{
printf("%d\t"i);
H
WAP to print the following pattern.
Pass1:12345
vtucode.in Page 23
Module-2: Decision control and looping statements
Pass 2: 12345
Pass3:12345
Pass4:12345
Pass 5: 12345
void main()
{
int i,j;
for(i=1;i<=5;i++)
{
printf("\nPass %d",i);
for(j=1;j<=5;j++)
{ printf("\t%d",j); }
1}
WAP to print following pattern.
* k k k ¥k k k k Kk ok
* k k ¥k ¥k k k ¥k ¥k X
* %k k ¥k ¥ k ¥k ¥ ¥ ¥
* % k ¥k ¥k k k ¥k ¥k %k
* k k ok ¥k ok k ¥k k¥ ¥
void main()
{
int i,j;
for(i=1;i<=5;i++)
{
printf("\n");
for(j=1;j<=10;j++)
vtucode.in Page 24
Module-2: Decision control and looping statements
{ printf(™* ); }
i
WAP to print the following pattern.
*
F#
Fkk
FFkkE
Fkkkk
void main()
{
inti,j;
for(i=1;i<=5;i++)
{
printf("\n");
for(j=1;j<=i;j++)
{
printf("™");
H
WAP to print following pattern
1
12
123
1234
12345
void main()
{
vtucode.in Page 25
Module-2: Decision control and looping statements
inti,j;
for(i=1;i<=5;i++)
{
printf("\n");
for(j=1;j<=i;j++)
{ printf("%d",)); By
WAP to print following pattern
1
22
333
4444
55555
void main()
{
int i,j;
for(i=1;i<=5;i++)
{
printf("\n");
for(j=1;j<=i;j++)
{ printf("%d"i); W
WAP to print following pattern.
0
12
345
6789
void main()
vtucode.in Page 26
Module-2: Decision control and looping statements
{
int i,j,count=0;
for(i=1;i<=4;i++)
{
printf("\n");
for(j=1;j<=i;j++)
{ printf("%d",count++); 1}
WAP to print following pattern.
A
AB
ABC
ABCD
ABCDE
ABCDEF
void main()
{
char i,j;
for(i=65;i<=70;i++)
{
printf("\n");
for(j=65;j<=i;j++)
{ printf("%c",); m
vtucode.in Page 27
Module-2: Decision control and looping statements
WAP to print following pattern.
1
12
123
1234
12345
void main()
{
int N = 5,i,j,k;
for (i =0; 1< N; i++)
{
for G=0;j<2*(N-i-1;j++)
{
printf(" *);
}
for (k = 0; k <= i; k++)
{
printf("%d “k+1);
}
printf("\n");
}
}
WAP to print the multiplication table of n, where n is entered by the user
void main()
{ int n,;
printf("Enter any number");
vtucode.in Page 28
Module-2: Decision control and looping statements
scanf("%d",&n);
for(i=0;i<=10;i++)
printf("\n%d X %d = %d"njii*n); }
WAP to print all numbers from m to n, thereby classifying them as even or odd.
void main()
{ int m,n,i;
printf("Enter the value of m: ");
scanf("%d",&m);
printf("Enter the value of n: ");
scanf("%d",&n);
for(i=m;i<=n;i++)
{
if(i%2==0)
printf("\n%d is even",i);
else
printf("\n%d is odd",i);
}
break statement
» The break statement is used to terminate the execution of the nearest enclosing
loop in which it appears.
* When compiler encounters a break statement, the control passes to the statement
that follows the loop in which the break statement appears. Its syntax is quite simple,
just type keyword break followed with a semi-colon.
break;
* In switch statement if the break statement is missing then every case from the
matched case label to the end of the switch, including the default, is executed.
vtucode.in Page 29
Module-2: Decision control and looping statements
if(condition)
break;
Transfers the control out of
while loop
if(condition)
break;
}while(...);
Transfers the control out of th
do-while loop
if(condition)
break;
loop
Transfers the control out of the
continue statement
if(condition)
break;
Transfers the control out of
inner for loop
» The continue statement can only appear in the body of aloop.
vtucode.in Page 30
Module-2: Decision control and looping statements
* When the compiler encounters a continue statement then the rest of the
statements in the loop are skipped and the control is unconditionally transferred
to the loop-continuation portion of the nearest enclosing loop. Its syntax is quite
simple, just type keyword continue followed with a semi-colon.
continue;
« If placed within a for loop, the continue statement causes a branch to the code
that updates the loop variable. For example,
inti;
for(i=1;i<=10;i++)
{ if(i==5)
continue;
printf("\t %d"i); }
while(...) do
{ {
if(condition) if(condition)
continue; continue;
} ywhile(...);
Transfers the control to Transfers the control to the
the condition expression of condition expression of the dothe while loop while loop
vtucode.in Page 31
Module-2: Decision control and looping statements
for(...) for(...)
{ {
if(condition) for(...)
continue; {
..... if(condition)
} continue;
Transfers the control to the | | .....
condition expression of the
for loop }
}
Transfers the control to the condition
expression of the inner for loop
goto statement
« The goto statement is used to transfer control to a specified label.
* Here label is an identifier that specifies the place where the branch is to be
made. Label can be any valid variable name that is followed by a colon (:).
* Note that label can be placed anywhere in the program either before or after the
goto statement. Whenever the goto statement is encountered the control is
immediately transferred to the statements following the label.
* Goto statement breaks the normal sequential execution of the program.
« If the label is placed after the goto statement then it is called a forward jump
and in case it is located before the goto statement, it is said to be a backward
jump.
* It is not necessary to use goto statement as it can always eliminated by
rearranging the code.
* Using the goto statement violates the rules of structured programming.
vtucode.in Page 32
Module-2: Decision control and looping statements
* Itis a good programming practice to use break, continue statements in
preference to goto whenever possible.
* Goto statements make the program code complicated and render the program
unreadable.
Example:
int num, sum=0;
read: // 1abel for go to statement
printf("\n Enter the number. Enter 999 to end : ");
scanf("%d", &num);
if (num != 999)
{
if(num < 0)
goto read; //jump to label- read
sum += num;
goto read; // jump to label- read
}
printf("\n Sum of the numbers entered by the user is = %d", sum);
*****End#*###
vtucode.in Page 33
Module-1 - Ecosystem & Biodiversity
OBJECTIVE TYPE QUESTIONS & ANSWERS:
The term 'Environment' has been derived from the French word which means to encircle or surround
a) Environ b) Oikos c) geo d) Aqua
Which of the following conceptual spheres of the environment is having the least storage capacity for matter?
a) Atmosphere b) Lithosphere c) Hydrosphere d) Biosphere
Which of the following components of the environment are effective transporters of matter?
a) Atmosphere and Hydrosphere c) Hydrosphere and Lithosphere
b) Atmosphere and Lithosphere d) Biosphere and Lithosphere
Biosphere is
a) The solid shell of inorganic materials on the surface of the earth
b) The thin shell of organic matter on the surface of earth comprising of all the living things
c) the sphere which occupies the maximum volume of all of the spheres
d) all of the above
Atmosphere consists of 79 per cent Nitrogen and 21 per cent Oxygen by
a) volume b) weight c) Density d) All the three
Which of the following is a biotic component of an ecosystem?
a) Fungi b) solar light c) temperature d) humidity
In an ecosystem, the flow of energy is
a) Bidirectional b) Cyclic c) Unidirectional d) Multidirectional
Which Pyramid is always upright
a) energy b) biomass c) numbers d) food chain
In complex ecosystems the degree of species diversity is
a) poor b) high c) medium d)none
The organisms who directly feed on producers are called
a) Herbivores b) Carnivores c) Decomposers d) Saprophytes
The sequence of eating and being eaten in an ecosystem is called
a) Food Chain b) carbon cycle c) hydrological cycle d) anthroposystem
Which of the following is a producer in an ecosystem
a) Plants and some bacteria capable of producing their own food
b) Animals
c) Human beings
d) Fish
Which of the following statements is false?
a) Inorganic nutrients are recycled in an ecosystem
b) Energy 'flows' through the ecosystem in the form of carbon-carbon bonds
c) Energy is recycled in an ecosystem
d) Respiration process releases energy
The largest reservoir of nitrogen in our planet is
a) Oceans b) Atmosphere c) biosphere d) Fossil fuels
In aquatic ecosystem phytoplankton can be considered as a
a) Consumer b) producer c) Saprotrophic organisms d) Macroconsumer
The basic requirements of human beings are provided by
a) Industrialization b) Agriculture c) Nature d) Urbanization
Environment is the life support system that includes
a) Air b) Water c) Land d) All of the above
In an ecosystem biological cycling of materials is maintained by
a) Producer b) Consumer c) Decomposer d) All of the above
Organisms which feed directly or indirectly on producers are called
a) Prey b) Consumers c) Decomposers d) Detritus\
The primary producers in a forest ecosystem are
a) Chlorophyll containing trees and plants
b) Herbivores
c) Carnivores
d) Bacteria and other microorganisms
Abiotic component includes
a) Soil b) Temperature c) Water d) All of the above
Which of the following statement is true
a) Green plants are self nourishing
b) Producers depends on consumers
c) Biotic components includes all non-living components
d) Herbivores depend on Carnivores
Primary consumer is
a) Herbivores b) Carnivores c) Macro consumers d) Omnivores
A predator is
a) An animal that is fed upon
b) An animal that feeds upon another animal
c) Animal that feeds upon both plants and animals
d) a primary consumer
The word 'Environment' is derived from
ViaCode
a) Greek b) French c) Spanish d) English
Which among the following is a climatic factor?
a) Pressure b) humidity c) temperature d) all of the above
Which of the following is the terrestrial ecosystem?
a) Forest b) Grass land c) Desert d) All of the above
World Environment day is on
a) 5th May b) 5th June c) 18th July d) 16th August
Factors responsible for balanced ecosystem are
a) Balance between predator and prey
b) Balance between vegetation, herbivorous and carnivorous
c) Balance between competing species and biotic factors
d) All of the above
Which of the following is absorbed by green plants from the atmosphere?
a) Carbon dioxide b) Water c) Nutrients d) All of above
Habitat refers to
a) Physical conditions of the place where organisms live
b) Chemical conditions of the place where organisms live
c) Both a & b
d) None of a or b
A food web consists of
a) a portion of a food chain
b) an organism's position in a food chain
c) interlocking food chains
d) a set of similar consumers
Which of the fallowing are producers'
a) Animals b) Human being c) Plants & Bacteria d) Fishes
Which of the fallowing is a ecosystem.
a) Forest b) desert c) Mountain d) All.
Environment means
a) Surrounding (Biotic + Abiotic components), in which organisms live.
b) Atmosphere around one self.
c) Sum total of social, Economical, biological behavior of animals.
d) Sum total of development activities around.
Which of the fallowing is not the meaning of ecosystem?
a) Unit where in all organisms live a healthy life.
b) a small unit that can be self sufficient.
c) Co-Existence of diverse things by mutual adjustment.
d) A unit includes all of the organisms in a given area interacting with the physical environment to form a natural unit of stability.
Which of it is not an example for an terrestrial ecosystem.
a) Forest b) Desert c) Water d) Grassland.
The factor responsible for stable ecosystem are balance between.
a) Predators & Pray b) Vegetation, Herbivores & carnivores.
c) Competing species & Biotic factor d) All the above.
Important physical factor responsible for a good habitat of a organism.
a) Light b) Temperature c) Humidity d) All the above
Which of the fallowing is not a prominent chemical responsible for a good habitat.
a) O_{2} b) CO_{2} c) SO_{2} d) Nutrienx !
41.is termed as the life zone of the earth.
a) Atmosphere b) Hydrosphere c) Biosphere d) Stratosphere.
An ecosystem is a region in which
a) Dead organism interact with their environment
b) Living organism do not interact with their environment
c) Living organism interact with their environment
d) All the above.
43 The term ecosystem was first proposed by
a) Jacob van verkul b) A G Transley c) Costraza d) Marie Gibbs.
The two major components of ecosystem are
a) Adiabatic & Isotropic b) Ecologic & climatologic
c) Cyclic & biologic d) Abiotic & biotic.
Biotic components includes
a) All living organisms b) water, mineral & gases
c) Self-nourishing green plants d) Light, temperature etc.
Food chain is divided into ---------basic categories
a) Four b) Three c) Five d) seven
The transfer of energy & nutrients from one feeding group of organization to another in a series is called.
a) Energy chain b) Food Chain c) Balanced ecosystem d) Food Web
In which of the following place we can find the cold deserts?
a) Bangalore b) Chennai c) Himalaya d) Rajasthan
What kind of climate we can find in the Thar Desert?
Code
a) Cold b) Dry c) Cool d) Moist
Where can we find babul tree?
a) In deserts ecosystems b) In river deltas
c) In grassland ecosystems d) In semi-arid ecosystems
Why Rann of Kutch attracts aquatic birds in monsoon season?
a) Because desert land is converted to forest land
b) Because desert land is converted to snow
c) Because desert land do not convert
d) Because desert land is converted to salt marshes
What makes desert region to become highly unproductive?
a) Salinity b) Sunlight c) Temperature d) Increase in the rain
How can desert ecosystems be conserved?
a) By minimizing the human activity
b) By pouring water to desert area
c) By deforestation
d) By killing organisms
Which of the following tribe protected trees from several generations in Rajasthan?
a) Bishnoi b) Papadi c) Korvanji d) Gudus
Where can we see Indira Gandhi Canal?
a) Gujarat b) Rajasthan c) Punjab d) Haryana
Which kind of soil we can found on the surface of Thar desert?
a) Rocky b) Moist c) Fertile d) Aeolian
Which is the biggest desert in the world including both hot and cold deserts?
VtuCode
a) Sahara b) Arctic c) Arabian d) Antarctica
How many parts are there in the forest ecosystem?
a) One b) c) Three
On which factor forest type is mainly dependent?
a) Abiotic b) Size of the forest c) Shape of trees d) Products from the trees
Where can we find coniferous forest in India?
a) Deserts b) River deltas c) Grassland d) Himalayan
Why most of the Sun light does not penetrate to the ground in evergreen forest?
a) Because of snowfall
b) Because of less temperature
c) Because of trees overlap with each other
d) Because of less rainfall
Which state in India has the maximum percentage of its area covered by forests?
a) Arunachal Pradesh b) Madhya Pradesh c) Mizoram d) Nagaland
Where can we find thorn forest in India?
uCode
a) Semi-arid regions b) Desert regions c) Himalayan regions d) Northeast
How forests increase the atmosphere's humidity?
a) By transpiration b) By inspiration c) By expiration d) By oxidation
Which of the following type of forest important for watersheds?
a) Tropical Evergreen forest b) Tropical Deciduous forest
c) Tropical Montana forests d) Grassland forest
How the tropical rain forest gets the name?
a) Due to less rain b) Due to heavy rain c) Due to moderate rain d) Due to no rain required
How many types of aquatic ecosystems are there?
tuCode
a) One b) Two c) Three d) Four
Where plants and animals live in aquatic ecosystems?
a) Water b) Land c) Air d) Fire
What made organisms to build their ecosystem in aquatic?
a) Curiosity b) Evolution c) Force from other organisms d) Increase in water level
Where can we find both running water as well as stagnant water?
a) Marine ecosystems b) Wetlands c) Coral reefs d) Freshwater ecosystems
Which is the largest ecosystem on Earth?
a) Desert b) Forest c) Grassland d) Oceans
Which of the following is among the world's most productive ecosystems in terms of biomass production?
a) Pond ecosystems b) Lake ecosystems c) Brackish water ecosystems d) River ecosystems
Which is the simplest aquatic ecosystem?
a) Pond b) Stream c) Lake d) Marine
Which ecosystem is known as giant permanent pond?
a) Lake Ecosystem b) Pond ecosystem c) Seashore ecosystem d) Marine ecosystem
How many oceans constitute the marine ecosystems around peninsular India?
a) One b) Two c) Three d) Four
Biodiversity can be broadly classified into how many types?
CuCode
a) 2 b) 5 c) 3 d) 4
Biodiversity is of importance as it offers:
a) Stability of ecosystems b) Stability of atmosphere
c) Stability of species d) Stability of research
The loss in biodiversity is not attributed to:
a) Explosion in the human population
b) Transforming earth's surface
c) Destruction of natural habitats
d) Use of sustainable products
In how many ways does the conservation of biodiversity work?
a) 5 b) 2 c) 3 d) 4
Which one of the following is not an in-situ conservation method?
a) Zoo b) National Parks c) Biosphere Reserves d) Sanctuaries
Which is an advantage of ex-situ conservation?
a) Cheap method b) Conserve large number of species together
c) Genetic process for breeding/long life d) Existence in natural habitat
Hot spot areas have:
a) Low density of biodiversity b) Only endangered plants
c) High density of hot springs d) High density of biodiversity
What is the cause of discoloration in fresh water?
tuCode
a) Fungal bloom b) Viral bloom c) An algae bloom d) Bacterial bloom
The Great Smog in 1952 caused in which city?
a) Delhi b) Lahore c) London d) New York
In which forest we can see deforestation to large extent?
a) Atlantic forest b) Amazon forest c) Borneo forest d) Sumatra forest
The biggest driver of deforestation is
a) Agriculture b) Forest fire c) Volcanic activities d) Soil erosion
The best way to reduce deforestation is by
a) Using more paper
b) Clear more area of trees to grow plant
c) Burning forest in order to create cultivated land
d) Clear more area of plants to grow trees
Due to deforestation how much fields worth of trees is lost per minute?
a) 12 football b) 24 football c) 36 football d) 48 football
Rain forest land is most often cleared for
tuCode
a) Pasture b) Forest fire c) Human activities d) High pressure
The main cause of wildfire is
a) Volcanic activity b) Lightening c) Pollution d) Human activity
Which nation is most affected by deforestation?
a) Honduras b) Indonesia c) Benin d) Ghana
Which type of farming cause more amount of deforestation?
a) Subsistence farming b) Commercial farming c) Mixed farming d) Dairy farming
BESK508-module-2-mcq.pdf
Environmental Studies
BESK508
MODULE-02
MODULE 2: ADVANCES IN ENERGY SYSTEM AND NATURAL RESOURCE MANAGEMENT
Which of the following supplies maximum amount of hydrogen gas?
a) Natural gas b) Anaerobic Digestion c) Wastewater treatment d) Electrolysis
Answer: a
In terms of greenhouse gas emissions, how good or bad is hydrogen fuel?
a) Major contributor of greenhouse gas emissions
b) Zero-emission fuel
c) Lowest contributor of greenhouse gas emissions
d) Hydrogen cannot be used as fuel
Answer: b
Which of the following use hydrogen as fuel?
VuCode
a) Fossil fuels b) Anaerobic digestion c) Fuel cells d) Cooking
Answer: c
Which of the following is the most popular application of hydrogen fuel cell?
a) Fuel cell vehicles b) Fuel cell energy power plants
c) Fuel cells stand-alone power supplies d) Fuel cells spacecraft
Answer: d
How is hydrogen gas produced from fossil fuels?
a) Partial oxidation of methane b) Electrolysis c) Evaporation d) Biomass gasification
Answer: a
What is the major drawback of steam-methane reforming technique to produce hydrogen?
vtucode.in
a) Capital intensive b) Releases greenhouse gases into atmosphere
c) A niche technology d) Poor efficiency
Answer: b
How does electrolysis produce hydrogen?
a) By running electricity to combine hydrogen and water
b) By separating water into hydrogen and oxygen and generating electricity
c) By passing electricity into water to separate it into hydrogen and oxygen
d) By passing electricity into water to evaporate it into hydrogen
Answer: c
Why is hydrogen hazardous as fuel?
a) Because of high ignition and low combustion energy
b) Because of high ignition and high combustion energy
c) Because low ignition and low combustion energy
d) Because of low ignition and high combustion energy
Answer: d
Traditionally, why is steam methane reforming preferred over electrolysis?
a) Because electrolysis requires electricity
b) Because electrolysis has lower production efficiency
c) Because steam methane reforming produces greenhouse gases
d) Because electrolysis produces greenhouse gases
Answer: a
What is the main problem in using hydrogen as fuel for vehicles?
a) Capital intensive
b) Storage
c) Fuel cell technology is not well established
d) Cars will become heavy
Answer: b
What is a fuel cell?
a) Converts heat energy to chemical energy
b) Converts heat energy to electrical energy
c) Converts chemical energy to electrical energy
d) Converts kinetic energy to heat energy.
How does hydrogen fuel cell work?
Answer: c
a) Membrane → hydrogen ions → electric current and recombination with oxygen
b) Electric current and recombination with oxygen → hydrogen ions → membrane
c) Hydrogen ions → membrane electric current and recombination with oxygen
d) Recombination with oxygen → electric current → membrane → hydrogen ions
Answer: d
vtucode.in 2
What does hydrogen fuel cell emit?
a) Water b) Steam c) Greenhouse gas d) Methane
Answer: a
Fuel cell vehicle is sourced by a battery.
a) True b) False
Answer: b
High pressure containers are used to store hydrogen.
a) True b) False
Answer: a
Which of the following energy has the greatest potential among all the sources of renewableenergy?
taCode
a) Solar energy b) Wind Energy c) Thermal energy d) Hydro-electrical energy
Answer: a
What is the rate of solar energy reaching the earth surface?
a) 1016W b) 865W c) 2854W d) 1912W
Answer: a
What is total amount of solar energy received by earth and atmosphere?
a) 3.8 X 1024 J/year b) 9.2 X 1024 J/year c) 5.4 X 1024 J/year d) 2.1 X 1024 J/year
Answer: a
Which is most common source of energy from which electricity is produced?
vtucode.in 3
a) Hydroelectricity b) Wind energy c) Coal d) Solar energy
Answer: c
Oil is estimated to last for more.
a) 100 years b) 500 years c) A decade d) 800 years
Answer: a
Complete the following reaction.
H2O+CO2\rightarrow
a) CH2O+O2 b) CO2+O2 c) H+CO2+O2 d) CH2O+H2O+O2
Answer: a
In what form is solar energy is radiated from the sun?
Code
a) Ultraviolet Radiation b) Infrared radiation c) Electromagnetic waves d) Transverse waves
Answer: c
What does MHD stands for in the energy field?
a) Magneto Hydro Dynamic b) Metal Hydrogen Detox
c) Micro Hybrid Drive d) Metering Head Differential
Answer: a
Solar radiation which reaches the surface without scattering or absorbed is called
a) Beam Radiation b) Infrared radiation c) Ultraviolet radiation d) Diffuse radiation
Answer: a
vtucode.in
The scattered solar radiation is called
a) Direct Radiation b) Beam Radiation c) Diffuse radiation d) Infrared Radiation
Answer: c
Solar radiation received at any point of earth is called
a) Insolation b) Beam Radiation c) Diffuse Radiation d) Infrared rays
Answer: a
Insolation is less
a) When the sun is low b) When the sun right above head
c) At night d) At sun rise
Answer: a
HW stands for
Code
a) High and Low water b) High Level Waste
c) Heated Low Level water d) High and Low Waste
Answer: b
28.What is unit of nuclear radiation?
Which type of fuel is removed from the reactor core after reaching end of core life service?
a) Burnt Fuel b) Spent fuel c) Engine oil d) Radioactive fuel
Answer: b
vtucode.in 5
The ocean thermal energy conversion (OTEC) is uses
a) Energy difference b) Potential difference c) Temperature difference d) Kinetic difference
Answer: c
OTEC is developed in
a) 1880 b) 1926 c) 1890 d) 1930
Answer: a
The OTEC is constructed in
Code
a) 1920 b) 1924 c) 1922 d) 1926
Answer: d
The by-product of the ocean thermal energy conversion is
a) Hot water b) Desalinated water c) Chemicals d) Gases
Answer: b
In ocean thermal energy conversion, the plant pumps the deep cold sea water and do notpump the surface sea water.
How many types of OTEC plants are there?
Closed cycle systems use the fluid having
a) High boiling points b) Low boiling points c) High viscosity d) Low viscosity
Answer: b
vtucode.in 6
Warm surface sea water is pumped through a
a) Heat exchanger b) Generator c) Evaporator d) Condenser
Answer: a
The heat exchanger to vaporize the fluid.
a) Condenses b) Heats c) Cools d) Evaporates
Answer: a
Open cycle OTEC uses surface water directly to make electricity.
a) Hot b) Warm c) Cool d) Icy
Answer: b
tuCode
In some cases, the steam drives the low pressure turbine attached to the electrical generator.
a) True b) False
Answer: a
The steam leaves the behind.
a) Salts b) Aluminium c) Copper d) Silver
Answer: a
The open cycle system produces water.
a) Desalinated b) Impure c) Contaminated d) Chlorinated
Answer: a
In method the sea water enters a vacuum chamber and flash evaporated.
a) Closed cycle system b) Open cycle system
c) Hybrid OTEC d) Neither closed nor open system
Answer: c
vtucode.in 7
How is OTEC caused?
a) By wind energy b) By geothermal energy c) By solar energy d) By gravitational force
Answer: c
What does OTEC stand for?
a) Ocean thermal energy cultivation b) Ocean thermal energy conversion
c) Ocean techno energy conservation d) Ocean thermal energy consumption
Answer: b
Which country has world's largest tidal power plant?
Code
a) Netherlands b) South Korea c) Laos d) Bolivia
Answer: b
Which type of turbine is commonly used in tidal energy?
a) Francis turbine b) Kaplan turbine c) Pelton wheel d) Gorlov turbine
Answer: b
How is water trapped from coastal waters?
a) By building canals b) By building dams c) By digging wells d) By storing in tanks
Answer: b
Water to the turbine is allowed through the
a) Pipes b) Sluice gates c) Canals d) Pumps
Answer: b
vtucode.in 8
The tides are rhythmic and constant.
a) True b) False
Answer:
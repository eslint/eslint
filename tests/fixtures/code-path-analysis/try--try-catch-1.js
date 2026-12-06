/*expected
initial->s1_1->s1_3->s1_5;
s1_1->s1_4->s1_5->final;
*/

try {
    foo();
} catch (err) {
    bar();
}

/*DOT
digraph {
    node[shape=box,style="rounded,filled",fillcolor=white];
    initial[label="",shape=circle,style=filled,fillcolor=black,width=0.25,height=0.25];
    final[label="",shape=doublecircle,style=filled,fillcolor=black,width=0.25,height=0.25];
    s1_1[label="Program:enter\nTryStatement:enter\nBlockStatement:enter\nExpressionStatement:enter\nCallExpression:enter\nIdentifier (foo)"];
    s1_3[label="CallExpression:exit\nExpressionStatement:exit\nBlockStatement:exit"];
    s1_5[label="TryStatement:exit\nProgram:exit"];
    s1_4[label="CatchClause:enter\nIdentifier (err)\nBlockStatement:enter\nExpressionStatement:enter\nCallExpression:enter\nIdentifier (bar)\nCallExpression:exit\nExpressionStatement:exit\nBlockStatement:exit\nCatchClause:exit"];
    initial->s1_1->s1_3->s1_5;
    s1_1->s1_4->s1_5->final;
}
*/

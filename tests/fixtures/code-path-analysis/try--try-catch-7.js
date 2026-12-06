/*expected
initial->s1_1->s1_2->s1_3->s1_5->s1_2->s1_9;
s1_3->s1_7->s1_8->s1_2;
s1_5->s1_6->s1_8;
s1_9->final;
*/

while (a) {
    try {
        bar();
        continue;
    } catch {
        baz();
    }
    qux();
}

/*DOT
digraph {
    node[shape=box,style="rounded,filled",fillcolor=white];
    initial[label="",shape=circle,style=filled,fillcolor=black,width=0.25,height=0.25];
    final[label="",shape=doublecircle,style=filled,fillcolor=black,width=0.25,height=0.25];
    s1_1[label="Program:enter\nWhileStatement:enter"];
    s1_2[label="Identifier (a)"];
    s1_3[label="BlockStatement:enter\nTryStatement:enter\nBlockStatement:enter\nExpressionStatement:enter\nCallExpression:enter\nIdentifier (bar)"];
    s1_5[label="CallExpression:exit\nExpressionStatement:exit\nContinueStatement"];
    s1_9[label="WhileStatement:exit\nProgram:exit"];
    s1_7[label="CatchClause:enter\nBlockStatement:enter\nExpressionStatement:enter\nCallExpression:enter\nIdentifier (baz)\nCallExpression:exit\nExpressionStatement:exit\nBlockStatement:exit\nCatchClause:exit"];
    s1_8[label="TryStatement:exit\nExpressionStatement:enter\nCallExpression:enter\nIdentifier (qux)\nCallExpression:exit\nExpressionStatement:exit\nBlockStatement:exit"];
    s1_6[style="rounded,dashed,filled",fillcolor="#FF9800",label="<<unreachable>>\nBlockStatement:exit"];
    initial->s1_1->s1_2->s1_3->s1_5->s1_2->s1_9;
    s1_3->s1_7->s1_8->s1_2;
    s1_5->s1_6->s1_8;
    s1_9->final;
}
*/

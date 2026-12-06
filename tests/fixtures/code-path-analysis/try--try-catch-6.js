/*expected
initial->s1_1->s1_2->s1_4->s1_5->s1_7->s1_2->s1_6->s1_7;
s1_4->s1_8->final;
*/

foo:
for (;;) {
    try {
        bar();
        break foo;
    } catch {
        baz();
    }
}

/*DOT
digraph {
    node[shape=box,style="rounded,filled",fillcolor=white];
    initial[label="",shape=circle,style=filled,fillcolor=black,width=0.25,height=0.25];
    final[label="",shape=doublecircle,style=filled,fillcolor=black,width=0.25,height=0.25];
    s1_1[label="Program:enter\nLabeledStatement:enter\nIdentifier (foo)\nForStatement:enter"];
    s1_2[label="BlockStatement:enter\nTryStatement:enter\nBlockStatement:enter\nExpressionStatement:enter\nCallExpression:enter\nIdentifier (bar)"];
    s1_4[label="CallExpression:exit\nExpressionStatement:exit\nBreakStatement:enter\nIdentifier (foo)\nBreakStatement:exit"];
    s1_5[style="rounded,dashed,filled",fillcolor="#FF9800",label="<<unreachable>>\nBlockStatement:exit"];
    s1_7[label="TryStatement:exit\nBlockStatement:exit"];
    s1_6[label="CatchClause:enter\nBlockStatement:enter\nExpressionStatement:enter\nCallExpression:enter\nIdentifier (baz)\nCallExpression:exit\nExpressionStatement:exit\nBlockStatement:exit\nCatchClause:exit"];
    s1_8[label="ForStatement:exit\nLabeledStatement:exit\nProgram:exit"];
    initial->s1_1->s1_2->s1_4->s1_5->s1_7->s1_2->s1_6->s1_7;
    s1_4->s1_8->final;
}
*/

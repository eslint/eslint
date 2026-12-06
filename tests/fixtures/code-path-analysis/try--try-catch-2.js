/*expected
initial->s1_1->s1_3->s1_6;
s1_1->s1_4->s1_5->s1_6->final;
s1_4->thrown;
*/

try {
    foo();
} catch (err) {
    throw err;
}

/*DOT
digraph {
    node[shape=box,style="rounded,filled",fillcolor=white];
    initial[label="",shape=circle,style=filled,fillcolor=black,width=0.25,height=0.25];
    final[label="",shape=doublecircle,style=filled,fillcolor=black,width=0.25,height=0.25];
    thrown[label="✘",shape=circle,width=0.3,height=0.3,fixedsize=true];
    s1_1[label="Program:enter\nTryStatement:enter\nBlockStatement:enter\nExpressionStatement:enter\nCallExpression:enter\nIdentifier (foo)"];
    s1_3[label="CallExpression:exit\nExpressionStatement:exit\nBlockStatement:exit"];
    s1_6[label="TryStatement:exit\nProgram:exit"];
    s1_4[label="CatchClause:enter\nIdentifier (err)\nBlockStatement:enter\nThrowStatement:enter\nIdentifier (err)\nThrowStatement:exit"];
    s1_5[style="rounded,dashed,filled",fillcolor="#FF9800",label="<<unreachable>>\nBlockStatement:exit\nCatchClause:exit"];
    initial->s1_1->s1_3->s1_6;
    s1_1->s1_4->s1_5->s1_6->final;
    s1_4->thrown;
}
*/

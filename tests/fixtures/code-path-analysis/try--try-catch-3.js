/*languageOptions
    { "sourceType": "commonjs" }
*/
/*expected
initial->s1_1->s1_3->s1_4->s1_5->s1_9->s1_11;
s1_1->s1_6->s1_7->s1_8->s1_9;
s1_3->s1_10->s1_11;
s1_1->s1_10;
s1_6->s1_10;
s1_7->s1_10;
s1_4->final;
s1_11->final;
*/

try {
    if (a) {
        return a;
    } else {
        throw b;
    }
} catch (err) {
    // do nothing.
}

foo();

/*DOT
digraph {
    node[shape=box,style="rounded,filled",fillcolor=white];
    initial[label="",shape=circle,style=filled,fillcolor=black,width=0.25,height=0.25];
    final[label="",shape=doublecircle,style=filled,fillcolor=black,width=0.25,height=0.25];
    s1_1[label="Program:enter\nTryStatement:enter\nBlockStatement:enter\nIfStatement:enter\nIdentifier (a)"];
    s1_3[label="BlockStatement:enter\nReturnStatement:enter\nIdentifier (a)"];
    s1_4[label="ReturnStatement:exit"];
    s1_5[style="rounded,dashed,filled",fillcolor="#FF9800",label="<<unreachable>>\nBlockStatement:exit"];
    s1_9[style="rounded,dashed,filled",fillcolor="#FF9800",label="<<unreachable>>\nIfStatement:exit\nBlockStatement:exit"];
    s1_11[label="TryStatement:exit\nExpressionStatement:enter\nCallExpression:enter\nIdentifier (foo)\nCallExpression:exit\nExpressionStatement:exit\nProgram:exit"];
    s1_6[label="BlockStatement:enter\nThrowStatement:enter\nIdentifier (b)"];
    s1_7[label="ThrowStatement:exit"];
    s1_8[style="rounded,dashed,filled",fillcolor="#FF9800",label="<<unreachable>>\nBlockStatement:exit"];
    s1_10[label="CatchClause:enter\nIdentifier (err)\nBlockStatement\nCatchClause:exit"];
    initial->s1_1->s1_3->s1_4->s1_5->s1_9->s1_11;
    s1_1->s1_6->s1_7->s1_8->s1_9;
    s1_3->s1_10->s1_11;
    s1_1->s1_10;
    s1_6->s1_10;
    s1_7->s1_10;
    s1_4->final;
    s1_11->final;
}
*/

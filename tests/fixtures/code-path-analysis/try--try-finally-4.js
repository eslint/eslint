/*languageOptions
    { "sourceType": "commonjs" }
*/
/*expected
initial->s1_1->s1_3->s1_4->s1_8->s1_9->s1_15->s1_18;
s1_1->s1_5->s1_6->s1_7->s1_8;
s1_3->s1_10->s1_16->s1_19;
s1_8->s1_10;
s1_9->s1_19;
s1_15->s1_19;
s1_1->s1_10;
s1_5->s1_10;
s1_6->s1_10->s1_19->final;
s1_19->thrown;
*/

try {
    try {
        if (a) {
            return;
        } else {
            throw err;
        }
    } finally {
        foo();
    }
} finally {
    bar();
}

last();

/*DOT
digraph {
    node[shape=box,style="rounded,filled",fillcolor=white];
    initial[label="",shape=circle,style=filled,fillcolor=black,width=0.25,height=0.25];
    final[label="",shape=doublecircle,style=filled,fillcolor=black,width=0.25,height=0.25];
    thrown[label="✘",shape=circle,width=0.3,height=0.3,fixedsize=true];
    s1_1[label="Program:enter\nTryStatement:enter\nBlockStatement:enter\nTryStatement:enter\nBlockStatement:enter\nIfStatement:enter\nIdentifier (a)"];
    s1_3[label="BlockStatement:enter\nReturnStatement"];
    s1_4[style="rounded,dashed,filled",fillcolor="#FF9800",label="<<unreachable>>\nBlockStatement:exit"];
    s1_8[style="rounded,dashed,filled",fillcolor="#FF9800",label="<<unreachable>>\nIfStatement:exit\nBlockStatement:exit"];
    s1_9[style="rounded,dashed,filled",fillcolor="#FF9800",label="<<unreachable>>\nBlockStatement:enter\nExpressionStatement:enter\nCallExpression:enter\nIdentifier (foo)"];
    s1_15[style="rounded,dashed,filled",fillcolor="#FF9800",label="<<unreachable>>\nCallExpression:exit\nExpressionStatement:exit\nBlockStatement:exit\nTryStatement:exit\nBlockStatement:exit"];
    s1_18[style="rounded,dashed,filled",fillcolor="#FF9800",label="<<unreachable>>\nBlockStatement:enter\nExpressionStatement:enter\nCallExpression:enter\nIdentifier (bar)\nCallExpression:exit\nExpressionStatement:exit\nBlockStatement:exit\nTryStatement:exit\nExpressionStatement:enter\nCallExpression:enter\nIdentifier (last)\nCallExpression:exit\nExpressionStatement:exit\nProgram:exit"];
    s1_5[label="BlockStatement:enter\nThrowStatement:enter\nIdentifier (err)"];
    s1_6[label="ThrowStatement:exit"];
    s1_7[style="rounded,dashed,filled",fillcolor="#FF9800",label="<<unreachable>>\nBlockStatement:exit"];
    s1_10[label="BlockStatement:enter\nExpressionStatement:enter\nCallExpression:enter\nIdentifier (foo)"];
    s1_16[label="CallExpression:exit\nExpressionStatement:exit\nBlockStatement:exit"];
    s1_19[label="BlockStatement:enter\nExpressionStatement:enter\nCallExpression:enter\nIdentifier (bar)\nCallExpression:exit\nExpressionStatement:exit\nBlockStatement:exit"];
    initial->s1_1->s1_3->s1_4->s1_8->s1_9->s1_15->s1_18;
    s1_1->s1_5->s1_6->s1_7->s1_8;
    s1_3->s1_10->s1_16->s1_19;
    s1_8->s1_10;
    s1_9->s1_19;
    s1_15->s1_19;
    s1_1->s1_10;
    s1_5->s1_10;
    s1_6->s1_10->s1_19->final;
    s1_19->thrown;
}
*/

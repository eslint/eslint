/*languageOptions
    { "sourceType": "commonjs" }
*/
/*expected
initial->s1_1->s1_3->s1_4->s1_5->s1_7->s1_8->s1_14->s1_16;
s1_1->s1_5;
s1_3->s1_9->s1_15->s1_17;
s1_5->s1_9;
s1_7->s1_9;
s1_8->s1_17;
s1_14->s1_17;
s1_1->s1_9->s1_17->final;
s1_16->final;
s1_17->thrown;
*/

try {
    try {
        if (a) {
            return;
        }
        abc();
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
    s1_5[label="IfStatement:exit\nExpressionStatement:enter\nCallExpression:enter\nIdentifier (abc)"];
    s1_7[label="CallExpression:exit\nExpressionStatement:exit\nBlockStatement:exit"];
    s1_8[label="BlockStatement:enter\nExpressionStatement:enter\nCallExpression:enter\nIdentifier (foo)"];
    s1_14[label="CallExpression:exit\nExpressionStatement:exit\nBlockStatement:exit\nTryStatement:exit\nBlockStatement:exit"];
    s1_16[label="BlockStatement:enter\nExpressionStatement:enter\nCallExpression:enter\nIdentifier (bar)\nCallExpression:exit\nExpressionStatement:exit\nBlockStatement:exit\nTryStatement:exit\nExpressionStatement:enter\nCallExpression:enter\nIdentifier (last)\nCallExpression:exit\nExpressionStatement:exit\nProgram:exit"];
    s1_9[label="BlockStatement:enter\nExpressionStatement:enter\nCallExpression:enter\nIdentifier (foo)"];
    s1_15[label="CallExpression:exit\nExpressionStatement:exit\nBlockStatement:exit"];
    s1_17[label="BlockStatement:enter\nExpressionStatement:enter\nCallExpression:enter\nIdentifier (bar)\nCallExpression:exit\nExpressionStatement:exit\nBlockStatement:exit"];
    initial->s1_1->s1_3->s1_4->s1_5->s1_7->s1_8->s1_14->s1_16;
    s1_1->s1_5;
    s1_3->s1_9->s1_15->s1_17;
    s1_5->s1_9;
    s1_7->s1_9;
    s1_8->s1_17;
    s1_14->s1_17;
    s1_1->s1_9->s1_17->final;
    s1_16->final;
    s1_17->thrown;
}
*/

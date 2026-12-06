/*expected
initial->s2_1->s2_2->s2_4->s2_10;
s2_1->s2_5->s2_6->s2_8->s2_10;
s2_2->s2_5;
s2_1->s2_11;
s2_5->s2_11;
s2_6->s2_11;
s2_8->s2_11->final;
s2_10->final;
s2_11->thrown;
*/
/*expected
initial->s1_1->final;
*/

function* generator() {
    try {
        yield 1;
        foo();
    } catch (err) {
        bar(err);
    } finally {
        baz();
    }
}

/*DOT
digraph {
    node[shape=box,style="rounded,filled",fillcolor=white];
    initial[label="",shape=circle,style=filled,fillcolor=black,width=0.25,height=0.25];
    final[label="",shape=doublecircle,style=filled,fillcolor=black,width=0.25,height=0.25];
    thrown[label="✘",shape=circle,width=0.3,height=0.3,fixedsize=true];
    s2_1[label="FunctionDeclaration:enter\nIdentifier (generator)\nBlockStatement:enter\nTryStatement:enter\nBlockStatement:enter\nExpressionStatement:enter\nYieldExpression:enter\nLiteral (1)"];
    s2_2[label="YieldExpression:exit\nExpressionStatement:exit\nExpressionStatement:enter\nCallExpression:enter\nIdentifier (foo)"];
    s2_4[label="CallExpression:exit\nExpressionStatement:exit\nBlockStatement:exit"];
    s2_10[label="BlockStatement:enter\nExpressionStatement:enter\nCallExpression:enter\nIdentifier (baz)\nCallExpression:exit\nExpressionStatement:exit\nBlockStatement:exit\nTryStatement:exit\nBlockStatement:exit\nFunctionDeclaration:exit"];
    s2_5[label="CatchClause:enter\nIdentifier (err)\nBlockStatement:enter\nExpressionStatement:enter\nCallExpression:enter\nIdentifier (bar)"];
    s2_6[label="Identifier (err)"];
    s2_8[label="CallExpression:exit\nExpressionStatement:exit\nBlockStatement:exit\nCatchClause:exit"];
    s2_11[label="BlockStatement:enter\nExpressionStatement:enter\nCallExpression:enter\nIdentifier (baz)\nCallExpression:exit\nExpressionStatement:exit\nBlockStatement:exit"];
    initial->s2_1->s2_2->s2_4->s2_10;
    s2_1->s2_5->s2_6->s2_8->s2_10;
    s2_2->s2_5;
    s2_1->s2_11;
    s2_5->s2_11;
    s2_6->s2_11;
    s2_8->s2_11->final;
    s2_10->final;
    s2_11->thrown;
}
digraph {
    node[shape=box,style="rounded,filled",fillcolor=white];
    initial[label="",shape=circle,style=filled,fillcolor=black,width=0.25,height=0.25];
    final[label="",shape=doublecircle,style=filled,fillcolor=black,width=0.25,height=0.25];
    s1_1[label="Program:enter\nFunctionDeclaration\nProgram:exit"];
    initial->s1_1->final;
}
*/

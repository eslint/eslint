/*expected
initial->s1_1->s1_2->s1_4->s1_10;
s1_1->s1_5->s1_6->s1_8->s1_10;
s1_2->s1_5->s1_11;
s1_6->s1_11;
s1_8->s1_11;
s1_10->final;
s1_11->thrown;
*/

try {
    obj.foo;
} catch (err) {
    obj.bar;
} finally {
	console.log("Done");
}

/*DOT
digraph {
    node[shape=box,style="rounded,filled",fillcolor=white];
    initial[label="",shape=circle,style=filled,fillcolor=black,width=0.25,height=0.25];
    final[label="",shape=doublecircle,style=filled,fillcolor=black,width=0.25,height=0.25];
    thrown[label="✘",shape=circle,width=0.3,height=0.3,fixedsize=true];
    s1_1[label="Program:enter\nTryStatement:enter\nBlockStatement:enter\nExpressionStatement:enter\nMemberExpression:enter\nIdentifier (obj)"];
    s1_2[label="Identifier (foo)"];
    s1_4[label="MemberExpression:exit\nExpressionStatement:exit\nBlockStatement:exit"];
    s1_10[label="BlockStatement:enter\nExpressionStatement:enter\nCallExpression:enter\nMemberExpression:enter\nIdentifier (console)\nIdentifier (log)\nMemberExpression:exit\nLiteral (Done)\nCallExpression:exit\nExpressionStatement:exit\nBlockStatement:exit\nTryStatement:exit\nProgram:exit"];
    s1_5[label="CatchClause:enter\nIdentifier (err)\nBlockStatement:enter\nExpressionStatement:enter\nMemberExpression:enter\nIdentifier (obj)"];
    s1_6[label="Identifier (bar)"];
    s1_8[label="MemberExpression:exit\nExpressionStatement:exit\nBlockStatement:exit\nCatchClause:exit"];
    s1_11[label="BlockStatement:enter\nExpressionStatement:enter\nCallExpression:enter\nMemberExpression:enter\nIdentifier (console)\nIdentifier (log)\nMemberExpression:exit\nLiteral (Done)\nCallExpression:exit\nExpressionStatement:exit\nBlockStatement:exit"];
    initial->s1_1->s1_2->s1_4->s1_10;
    s1_1->s1_5->s1_6->s1_8->s1_10;
    s1_2->s1_5->s1_11;
    s1_6->s1_11;
    s1_8->s1_11;
    s1_10->final;
    s1_11->thrown;
}
*/

/*expected
initial->s1_1->s1_3->s1_4->s1_6->s1_2->s1_7->s1_2;
s1_3->s1_9->s1_10;
s1_4->s1_9;
s1_6->s1_8->s1_10;
s1_7->s1_8;
s1_10->final;
*/

try {
    for (let x of obj.xs) {
    }
} catch (err) {
}

/*DOT
digraph {
    node[shape=box,style="rounded,filled",fillcolor=white];
    initial[label="",shape=circle,style=filled,fillcolor=black,width=0.25,height=0.25];
    final[label="",shape=doublecircle,style=filled,fillcolor=black,width=0.25,height=0.25];
    s1_1[label="Program:enter\nTryStatement:enter\nBlockStatement:enter\nForOfStatement:enter"];
    s1_3[label="MemberExpression:enter\nIdentifier (obj)"];
    s1_4[label="Identifier (xs)"];
    s1_6[label="MemberExpression:exit"];
    s1_2[label="VariableDeclaration:enter\nVariableDeclarator:enter\nIdentifier (x)\nVariableDeclarator:exit\nVariableDeclaration:exit"];
    s1_7[label="BlockStatement"];
    s1_9[label="CatchClause:enter\nIdentifier (err)\nBlockStatement\nCatchClause:exit"];
    s1_10[label="TryStatement:exit\nProgram:exit"];
    s1_8[label="ForOfStatement:exit\nBlockStatement:exit"];
    initial->s1_1->s1_3->s1_4->s1_6->s1_2->s1_7->s1_2;
    s1_3->s1_9->s1_10;
    s1_4->s1_9;
    s1_6->s1_8->s1_10;
    s1_7->s1_8;
    s1_10->final;
}
*/

/*expected
initial->s1_1->s1_3->s1_2->s1_5->s1_2;
s1_3->s1_6->s1_8;
s1_5->s1_6;
s1_3->s1_7->s1_8->final;
*/

try {
    for (let x of xs) {
    }
} catch (err) {
}

/*DOT
digraph {
    node[shape=box,style="rounded,filled",fillcolor=white];
    initial[label="",shape=circle,style=filled,fillcolor=black,width=0.25,height=0.25];
    final[label="",shape=doublecircle,style=filled,fillcolor=black,width=0.25,height=0.25];
    s1_1[label="Program:enter\nTryStatement:enter\nBlockStatement:enter\nForOfStatement:enter"];
    s1_3[label="Identifier (xs)"];
    s1_2[label="VariableDeclaration:enter\nVariableDeclarator:enter\nIdentifier (x)\nVariableDeclarator:exit\nVariableDeclaration:exit"];
    s1_5[label="BlockStatement"];
    s1_6[label="ForOfStatement:exit\nBlockStatement:exit"];
    s1_8[label="TryStatement:exit\nProgram:exit"];
    s1_7[label="CatchClause:enter\nIdentifier (err)\nBlockStatement\nCatchClause:exit"];
    initial->s1_1->s1_3->s1_2->s1_5->s1_2;
    s1_3->s1_6->s1_8;
    s1_5->s1_6;
    s1_3->s1_7->s1_8->final;
}
*/

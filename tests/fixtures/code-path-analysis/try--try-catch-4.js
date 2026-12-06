/*expected
initial->s1_1->s1_3->s1_4->s1_5->s1_6->s1_10->s1_13;
s1_1->s1_6;
s1_3->s1_7->s1_8->s1_9->s1_10;
s1_4->s1_7;
s1_1->s1_7->s1_11->s1_12->s1_13;
s1_8->s1_11;
s1_13->final;
s1_11->thrown;
*/

try {
    try {
        if (a) {
            throw err;
        }
    } catch (err) {
        throw err;
    }
} catch (err) {
    throw err;
}


/*DOT
digraph {
    node[shape=box,style="rounded,filled",fillcolor=white];
    initial[label="",shape=circle,style=filled,fillcolor=black,width=0.25,height=0.25];
    final[label="",shape=doublecircle,style=filled,fillcolor=black,width=0.25,height=0.25];
    thrown[label="✘",shape=circle,width=0.3,height=0.3,fixedsize=true];
    s1_1[label="Program:enter\nTryStatement:enter\nBlockStatement:enter\nTryStatement:enter\nBlockStatement:enter\nIfStatement:enter\nIdentifier (a)"];
    s1_3[label="BlockStatement:enter\nThrowStatement:enter\nIdentifier (err)"];
    s1_4[label="ThrowStatement:exit"];
    s1_5[style="rounded,dashed,filled",fillcolor="#FF9800",label="<<unreachable>>\nBlockStatement:exit"];
    s1_6[label="IfStatement:exit\nBlockStatement:exit"];
    s1_10[label="TryStatement:exit\nBlockStatement:exit"];
    s1_13[label="TryStatement:exit\nProgram:exit"];
    s1_7[label="CatchClause:enter\nIdentifier (err)\nBlockStatement:enter\nThrowStatement:enter\nIdentifier (err)"];
    s1_8[label="ThrowStatement:exit"];
    s1_9[style="rounded,dashed,filled",fillcolor="#FF9800",label="<<unreachable>>\nBlockStatement:exit\nCatchClause:exit"];
    s1_11[label="CatchClause:enter\nIdentifier (err)\nBlockStatement:enter\nThrowStatement:enter\nIdentifier (err)\nThrowStatement:exit"];
    s1_12[style="rounded,dashed,filled",fillcolor="#FF9800",label="<<unreachable>>\nBlockStatement:exit\nCatchClause:exit"];
    initial->s1_1->s1_3->s1_4->s1_5->s1_6->s1_10->s1_13;
    s1_1->s1_6;
    s1_3->s1_7->s1_8->s1_9->s1_10;
    s1_4->s1_7;
    s1_1->s1_7->s1_11->s1_12->s1_13;
    s1_8->s1_11;
    s1_13->final;
    s1_11->thrown;
}
*/
